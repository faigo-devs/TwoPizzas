import { sleep } from './session-run.mjs';

const Totals = { scrum: 14, kanban: 15 };

const Screens = [
  { number: 1, name: 'tour-laptop', width: 1280, height: 800, frameworks: ['scrum', 'kanban'] },
  { number: 2, name: 'tour-small-laptop', width: 1024, height: 768, frameworks: ['scrum'] },
  { number: 3, name: 'tour-tablet', width: 768, height: 1024, frameworks: ['kanban'] },
  { number: 4, name: 'tour-phone', width: 390, height: 844, frameworks: ['scrum', 'kanban'] },
];

async function inView(player) {
  return player.exec(`
    return await page.evaluate(() => {
      const tour = document.querySelector('.lg-tour');
      const coach = document.querySelector('.lg-coach');
      const stage = document.querySelector('.lg-tour__stage');
      const heading = document.getElementById('lg-coach-title');
      if (tour === null || coach === null || stage === null || heading === null) return null;
      const box = heading.getBoundingClientRect();
      const seen =
        box.top >= 0 &&
        box.top + 8 <= innerHeight &&
        [box.left + 24, (box.left + box.right) / 2, box.right - 24].every((x) => {
          const hit = document.elementFromPoint(x, box.top + 8);
          return hit !== null && heading.contains(hit);
        });
      return {
        step: tour.dataset.tourStep,
        position: getComputedStyle(coach).position,
        heading: seen,
        headingTop: Math.round(box.top),
        coachBottom: Math.round(coach.getBoundingClientRect().bottom),
        stageTop: Math.round(stage.getBoundingClientRect().top),
      };
    });
  `);
}

async function next(player, last) {
  const bar = await player.exec(`return await page.locator('.lg-tourbar').isVisible();`);
  if (bar) await player.clickKey(last ? 'tour.finishShort' : 'tour.next', {}, '.lg-tourbar');
  else await player.clickKey(last ? 'tour.finish' : 'tour.next', {}, '.lg-coach__moves');
}

async function tourOf(run, player, framework, screen) {
  const t = player.t;
  const where = `${framework} at ${screen.width}x${screen.height}`;
  if (framework === 'kanban') await player.exec(`return await chooseValue('kanban');`);
  await player.clickKey('start.solo');
  const total = Totals[framework];
  for (let step = 1; step <= total; step += 1) {
    const label = t('tour.step', { n: step, total });
    await run.until(`tour ${where} shows ${label}`, () => player.dom.text.toLowerCase().includes(label.toLowerCase()), { timeoutMs: 20_000, players: [player] });
    await sleep(500);
    await player.probe();
    const active = player.dom.active;
    run.check(active !== null && active.id === 'lg-coach-title', `tour ${framework}: the coach heading has focus on each step`, {
      player,
      expected: 'focus on the coach heading',
      found: active === null ? 'none' : `${active.tag}#${active.id}`,
    });
    const view = await inView(player);
    const shown = view !== null && view.heading && view.position !== 'sticky' && view.position !== 'fixed' && view.stageTop >= view.coachBottom;
    run.check(shown, `tour ${framework}: after Next the step text is in view and the screen starts below it, nothing under the coach`, {
      player,
      expected: 'coach heading uncovered, coach in the page flow, screen top below the coach',
      found:
        view === null
          ? 'no tour'
          : `${where} step ${view.step}: heading seen ${view.heading} at ${view.headingTop}, coach ${view.position} ending at ${view.coachBottom}, screen top ${view.stageTop}`,
    });
    run.counters.bump(`tour ${framework} steps shown`);
    await next(player, step === total);
  }
  await run.until(`tour ${where} closing panel`, () => player.dom.text.toLowerCase().includes(t('tour.end.title').toLowerCase()), { timeoutMs: 20_000, players: [player] });
  run.check(true, `tour ${framework}: the closing panel follows the last step`, { player });
  await player.clickKey('summary.again');
  await run.until(`tour ${where} back on the start screen`, () => player.hasText(t('start.create')), { timeoutMs: 20_000, players: [player] });
  run.check(true, `tour ${framework}: the closing panel returns to the start screen`, { player });
}

/**
 * Walks the guided tour with Next from the first stop to the closing panel on a laptop, a small laptop, a tablet and a phone, one page each, no room.
 */
export async function playTour(run) {
  for (const screen of Screens) {
    const player = run.createPlayer({ number: screen.number, lang: 'en', width: screen.width, height: screen.height, name: screen.name });
    await player.open(run.pageUrl);
    await run.until(`the start screen is drawn at ${screen.width}x${screen.height}`, () => player.hasText(player.t('start.solo')), { timeoutMs: 20_000, players: [player] });
    for (const framework of screen.frameworks) await tourOf(run, player, framework, screen);
  }
}
