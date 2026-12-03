import { stepsFor } from '../../../app/game/tour/steps.ts';
import { sleep } from './session-run.mjs';

const Totals = { scrum: 14, kanban: 15 };

const Regions = Object.fromEntries([...stepsFor('scrum'), ...stepsFor('kanban')].map((step) => [step.id, step.region]));

const Screens = [
  { number: 1, name: 'tour-laptop', width: 1280, height: 800, frameworks: ['scrum', 'kanban'] },
  { number: 2, name: 'tour-small-laptop', width: 1024, height: 768, frameworks: ['scrum'] },
  { number: 3, name: 'tour-tablet', width: 768, height: 1024, frameworks: ['kanban'] },
  { number: 4, name: 'tour-phone', width: 390, height: 844, frameworks: ['scrum', 'kanban'] },
];

async function inView(player) {
  return player.exec(
    `
    return await page.evaluate((regions) => {
      const tour = document.querySelector('.lg-tour');
      const coach = document.querySelector('.lg-coach');
      if (tour === null || coach === null) return null;
      const seen = (node) => {
        if (node === null) return false;
        const box = node.getBoundingClientRect();
        if (box.top < 0 || box.top + 8 > innerHeight) return false;
        return [box.left + 24, (box.left + box.right) / 2, box.right - 24].every((x) => {
          const hit = document.elementFromPoint(x, box.top + 8);
          return hit !== null && node.contains(hit);
        });
      };
      const step = tour.dataset.tourStep;
      const region = document.querySelector('.lg-tour__stage ' + regions[step]);
      const lowest = innerHeight - parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom);
      const under = coach.getBoundingClientRect().bottom;
      return {
        step,
        sticky: getComputedStyle(coach).position === 'sticky',
        region: seen(region),
        upper: region !== null && region.getBoundingClientRect().top <= (under + lowest) / 2,
        heading: seen(document.getElementById('lg-coach-title')),
        regionTop: region === null ? null : Math.round(region.getBoundingClientRect().top),
        coachBottom: Math.round(coach.getBoundingClientRect().bottom),
      };
    }, A.regions);
    `,
    { regions: Regions },
  );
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
    const shown = view !== null && (view.sticky ? view.region && view.upper : view.region || view.heading);
    run.check(shown, `tour ${framework}: the step's marked area is in view, not under the coach or a bar`, {
      player,
      expected: 'the top of the marked area uncovered, in the upper half under a sticky coach (on a phone or tablet, or the coach heading)',
      found: view === null ? 'no tour' : `${where} step ${view.step}: area top ${view.regionTop}, coach bottom ${view.coachBottom}, sticky coach ${view.sticky}`,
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
