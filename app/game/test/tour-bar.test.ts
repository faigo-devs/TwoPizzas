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

test('D-137: the coach is never sticky, so it covers nothing on any screen', () => {
  const polish = readFileSync(new URL('../../styles/polish.css', import.meta.url), 'utf8');
  for (const sheet of [polish, css]) {
    for (const rule of sheet.split('}').filter((block) => block.includes('.lg-coach'))) {
      assert.equal(/position:\s*(sticky|fixed)/.test(rule), false, rule);
    }
  }
  assert.equal(polish.includes('--lg-coach-h'), false);
  assert.equal(polish.includes('scroll-margin-top: 15rem'), false);
});

test('D-137: a new step brings the coach into view; a work space opened during a step scrolls itself into view', () => {
  assert.ok(tour.includes('if (arrived) bring(node);'));
  assert.ok(tour.includes("else document.querySelector('.lg-work-space')?.scrollIntoView({ block: 'nearest' });"));
  assert.ok(tour.includes('if (!arrived && (opened === null || !step.task)) return;'));
});
