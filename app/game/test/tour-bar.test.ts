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
