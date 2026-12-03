import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { en } from '../../i18n/en.ts';
import { ro } from '../../i18n/ro.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const retro = read('../screens/Retro.tsx');
const plan = read('../screens/Plan.tsx');
const replenish = read('../screens/Replenish.tsx');
const polish = read('../../styles/polish.css');
const tour = read('../../styles/tour.css');

function phoneBlocks(css: string): string[] {
  return css.split('@media (max-width: 40rem) {').slice(1).map((rest) => rest.slice(0, rest.indexOf('\n}')));
}

test('D-126: the retrospective vote with no notes says so and hides the votes counter', () => {
  assert.ok(retro.includes("if (retro.notes.length === 0) return <p class=\"lg-muted\">{t('retro.noNotes')}</p>;"));
  assert.ok(/retro\.notes\.length > 0 \? \(\s*<p class="lg-counter"/.test(retro));
  assert.equal(en['retro.noNotes'], 'No notes to vote on.');
  assert.equal(ro['retro.noNotes'], 'Nicio notă de votat.');
});

test('D-126: on a phone the puzzle footer sits in the page flow in every game, not only in the tour', () => {
  assert.ok(phoneBlocks(polish).some((block) => /\.lg-ws__foot(?:,\s*[^{]+)? \{\s*position: static;/.test(block)));
  assert.equal(tour.includes('.lg-ws__foot'), false);
});

test('D-126: the item legend is body text, and the goal bonus says when it counts', () => {
  assert.ok(plan.includes('<p class="lg-legend">'));
  assert.ok(replenish.includes('<p class="lg-legend">'));
  assert.ok(/\.lg-legend \{[^}]*color: var\(--lg-text\);[^}]*font-size: var\(--lg-t-base\);/.test(polish));
  assert.equal(en['goal.bonus'], '+{bonus} value if met');
  assert.equal(ro['goal.bonus'], '+{bonus} valoare dacă obiectivul e atins');
});
