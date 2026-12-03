import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createT } from '../../i18n/index.ts';
import { itemsOfTheme, themeCount } from '../format.ts';

test('D-111: the goal vote lists the items of one theme as id and name, in backlog order', () => {
  const view = {
    items: [
      { id: 'A1', theme: 'payments', subject: 'checkout-service' },
      { id: 'A2', theme: 'accounts', subject: 'login-flow' },
      { id: 'A3', theme: 'payments', subject: 'invoice-export' },
    ],
  } as unknown as Parameters<typeof itemsOfTheme>[0];
  assert.deepEqual(itemsOfTheme(view, 'payments'), [
    { id: 'A1', subject: 'checkout-service' },
    { id: 'A3', subject: 'invoice-export' },
  ]);
  assert.deepEqual(itemsOfTheme(view, 'notifications'), []);
});

test('D-129: the Product Backlog counts the goal theme items left and selected, without reordering', () => {
  const view = {
    items: [
      { id: 'A1', theme: 'payments', subject: 'checkout-service', status: 'todo' },
      { id: 'A2', theme: 'accounts', subject: 'login-flow', status: 'backlog' },
      { id: 'A3', theme: 'payments', subject: 'invoice-export', status: 'backlog' },
      { id: 'A4', theme: 'payments', subject: 'refunds', status: 'backlog' },
    ],
  } as unknown as Parameters<typeof themeCount>[0];
  assert.deepEqual(themeCount(view, 'payments'), { left: 2, selected: 1 });
  assert.deepEqual(themeCount(view, 'notifications'), { left: 0, selected: 0 });
  assert.equal(createT('en')('commit.goalCount', { theme: 'payments', left: 2, selected: 1 }), 'Sprint Goal feature, Payments: 2 items left in the Product Backlog, 1 selected.');
  assert.equal(createT('ro')('commit.goalCount', { theme: 'payments', left: 1, selected: 2 }), 'Funcționalitatea Sprint Goal‑ului, Plăți: 1 element rămas în Product Backlog, 2 selectate.');
});

test('D-129: in Sprint Planning the goal theme cards carry a full frame, and the list keeps the backlog order', () => {
  const plan = readFileSync(new URL('../screens/Plan.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../../styles/game.css', import.meta.url), 'utf8');
  assert.ok(plan.includes("class={marks.goalTheme ? 'is-goal' : undefined}"));
  assert.ok(plan.includes("t('commit.goalCount', { theme: planning.goal, ...themeCount(view, planning.goal) })"));
  assert.ok(plan.includes("const backlog = view.items.filter((item) => item.status === 'backlog');"));
  assert.ok(/\.lg-pulls \.lg-item\.is-goal \{[^}]*border-color: var\(--lg-accent\);/.test(css));
});
