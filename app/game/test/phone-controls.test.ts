import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const plan = read('../screens/Plan.tsx');
const replenish = read('../screens/Replenish.tsx');
const screens = read('../../styles/screens.css');
const puzzle = read('../../styles/puzzle.css');
const polish = read('../../styles/polish.css');
const phone = (css: string) => css.split('@media (max-width: 40rem) {').slice(1).join('\n');

test('D-133: the Ready counter keeps its figure on one line', () => {
  assert.ok(replenish.includes('<strong class="lg-sum__count">'));
  assert.ok(/\.lg-sum__count \{[^}]*white-space: nowrap;/.test(screens));
});

test('D-133: on a phone a merge row gives the base value the full width', () => {
  assert.ok(/\.lg-merge__table tr \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/.test(phone(puzzle)));
  assert.ok(/\.lg-merge__table td:first-of-type \{\s*grid-column: 1 \/ -1;/.test(phone(puzzle)));
});

test('D-133: planning poker keeps the Reveal slot from the start and draws the other estimates as buttons', () => {
  assert.ok(plan.includes("{isFacilitator && !poker.revealed ? ("));
  assert.ok(plan.includes("disabled={!view.controls.includes('poker_reveal')}"));
  assert.ok(plan.includes('<Button key={value} variant="secondary" size="sm" onClick={() => act({ type: \'plan.poker_record\''));
});

test('D-133: on a phone every quiet button has a border', () => {
  assert.ok(/\.lg-btn--quiet \{\s*--lg-btn-fg: var\(--lg-text\);\s*--lg-btn-bd: var\(--lg-line-strong\);/.test(phone(polish)));
});
