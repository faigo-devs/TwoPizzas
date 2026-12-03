import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createT } from '../../i18n/index.ts';
import { roleHandover } from '../format.ts';

type View = Parameters<typeof roleHandover>[0];
type TimedPhase = Parameters<typeof roleHandover>[1];

function viewOf(framework: 'scrum' | 'kanban', selfId: string, facilitatorId = 'p2'): View {
  return {
    framework,
    selfId,
    facilitatorId,
    players: [
      { id: 'p1', seat: 1, name: 'Fulg' },
      { id: 'p2', seat: 2, name: 'Zeamă' },
      { id: 'p3', seat: 3, name: null },
    ],
  } as unknown as View;
}

function phaseOf(kind: string, iteration: number): TimedPhase {
  return { kind, iteration } as unknown as TimedPhase;
}

test('D-140: the second planning card names who facilitates now, or tells that player', () => {
  const en = createT('en');
  const ro = createT('ro');
  assert.equal(roleHandover(viewOf('scrum', 'p1'), phaseOf('plan', 2), en), 'Sprint 2: Zeamă is now the Scrum Master.');
  assert.equal(roleHandover(viewOf('scrum', 'p1'), phaseOf('plan', 2), ro), 'Sprint 2: Zeamă e acum Scrum Master.');
  assert.equal(
    roleHandover(viewOf('scrum', 'p2'), phaseOf('plan', 2), en),
    'Sprint 2: you are now the Scrum Master. You press Begin on each card.',
  );
  assert.equal(
    roleHandover(viewOf('scrum', 'p2'), phaseOf('plan', 2), ro),
    'Sprint 2: acum tu ești Scrum Master. Tu apeși Începe pe fiecare card.',
  );
  assert.equal(roleHandover(viewOf('kanban', 'p1'), phaseOf('plan', 2), en), 'Round 2: Zeamă facilitates now.');
  assert.equal(roleHandover(viewOf('kanban', 'p1'), phaseOf('plan', 2), ro), 'Runda 2: acum facilitează Zeamă.');
  assert.equal(
    roleHandover(viewOf('kanban', 'p2'), phaseOf('plan', 2), ro),
    'Runda 2: acum tu facilitezi. Tu apeși Începe pe fiecare card.',
  );
  assert.equal(roleHandover(viewOf('scrum', 'p1', 'p3'), phaseOf('plan', 2), en), 'Sprint 2: Player 3 is now the Scrum Master.');
});

test('D-140: no notice in the first iteration, on any other card, or without a facilitator', () => {
  const en = createT('en');
  assert.equal(roleHandover(viewOf('scrum', 'p1'), phaseOf('plan', 1), en), null);
  for (const kind of ['work', 'daily', 'inspect', 'retro']) {
    assert.equal(roleHandover(viewOf('scrum', 'p1'), phaseOf(kind, 2), en), null, kind);
  }
  assert.equal(roleHandover(viewOf('scrum', 'p1', 'gone'), phaseOf('plan', 2), en), null);
});

test('D-140: the phase card shows the notice above the card, as an info notice', () => {
  const card = readFileSync(new URL('../screens/Card.tsx', import.meta.url), 'utf8');
  assert.ok(card.includes('const handover = roleHandover(view, phase, t);'));
  assert.ok(card.includes('<p class="lg-notice lg-notice--info">{handover}</p>'));
});
