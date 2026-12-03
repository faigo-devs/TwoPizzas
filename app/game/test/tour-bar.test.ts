import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { en } from '../../i18n/en.ts';
import { ro } from '../../i18n/ro.ts';

const tour = readFileSync(new URL('../tour/Tour.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../../styles/tour.css', import.meta.url), 'utf8');

test('D-128: when the task is done, focus goes to the Next button the player can see', () => {
  assert.ok(tour.includes("document.querySelectorAll<HTMLElement>('.lg-coach__moves .lg-btn--tour, .lg-tourbar .lg-btn--tour')"));
  assert.ok(tour.includes('nexts.find((next) => next.offsetParent !== null)?.focus()'));
});

test('D-128: the phone tour bar says Done and marks its Next button', () => {
  assert.ok(/\{done \? \(\s*<span class="lg-tourbar__done">[\s\S]*?t\('tour\.doneShort'\)/.test(tour));
  assert.ok(tour.includes("class={done ? 'is-ready' : undefined} onClick={() => tourGo(index + 1)}"));
  const phone = css.slice(css.indexOf('@media (max-width: 40rem)'));
  assert.ok(/\.lg-tourbar \.lg-btn\.is-ready \{[^}]*outline: 3px solid var\(--lg-tour-strong\);/.test(phone));
  assert.equal(en['tour.doneShort'], 'Done');
  assert.equal(ro['tour.doneShort'], 'Gata');
});

test('D-131: on a phone the tour bar is the only sticky bar, and the retrospective action bar sits in the page', () => {
  const phone = css.slice(css.indexOf('@media (max-width: 40rem)'));
  assert.ok(/\.lg-tour \.lg-actionbar \{\s*position: static;/.test(phone));
  const polish = readFileSync(new URL('../../styles/polish.css', import.meta.url), 'utf8');
  assert.ok(/@media \(max-width: 40rem\) \{[^@]*\.lg-actionbar--flow \{\s*position: static;/.test(polish));
  const retro = readFileSync(new URL('../screens/Retro.tsx', import.meta.url), 'utf8');
  assert.ok(/\{canChoose \? \(\s*<ActionBar flow>/.test(retro));
});

test('D-131: the phone tour bar fits one row at 360 px with the short step and finish labels', () => {
  assert.ok(tour.includes("<strong aria-hidden=\"true\">{t('tour.stepShort', { n, total: steps.length })}</strong>"));
  assert.ok(tour.includes("<span class=\"lg-sr\">{t('tour.step', { n, total: steps.length })}</span>"));
  assert.ok(tour.includes("{last ? t('tour.finishShort') : t('tour.next')}"));
  assert.equal(en['tour.stepShort'], '{n} / {total}');
  assert.equal(ro['tour.finishShort'], 'Încheie');
});

test('D-136: every tour step names the area it marks, and the tour style marks that same area', async () => {
  const { stepsFor } = await import('../tour/steps.ts');
  for (const step of [...stepsFor('scrum'), ...stepsFor('kanban')]) {
    assert.ok(css.includes(`.lg-tour[data-tour-step='${step.id}'] ${step.region}`), step.id);
  }
});

test('D-136: on a laptop the scroll offset is the sticky coach, measured, and a new step brings its area into view', () => {
  const polish = readFileSync(new URL('../../styles/polish.css', import.meta.url), 'utf8');
  const laptop = polish.slice(polish.indexOf('@media (min-width: 64rem) and (min-height: 40rem)'));
  assert.ok(/:root:has\(\.lg-coach:not\(\.lg-coach--end\)\) \{\s*scroll-padding-top: calc\(5rem \+ var\(--lg-coach-h, [0-9.]+rem\)\);/.test(laptop));
  assert.equal(polish.includes('scroll-margin-top: 15rem'), false);
  assert.ok(tour.includes("setProperty('--lg-coach-h', `${node.offsetHeight}px`)"));
  assert.ok(tour.includes('step.region'));
  assert.ok(tour.includes("removeProperty('--lg-coach-h')"));
});
