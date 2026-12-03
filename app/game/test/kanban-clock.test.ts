import assert from 'node:assert/strict';
import { test } from 'node:test';
import { en } from '../../i18n/en.ts';
import { ro } from '../../i18n/ro.ts';
import { framed } from '../format.ts';

test('D-132: a Kanban session reads the Kanban variant of a key when one exists, Scrum keeps the base', () => {
  assert.equal(framed('phase.timeboxLabel', 'kanban'), 'phase.timeboxLabel.kanban');
  assert.equal(framed('phase.timeboxLabel', 'scrum'), 'phase.timeboxLabel');
  assert.equal(framed('observation.plan.overtime.text', 'kanban'), 'observation.plan.overtime.text.kanban');
  assert.equal(framed('observation.work.wipHigh.text', 'kanban'), 'observation.work.wipHigh.text');
});

test('D-132: nothing a Kanban session shows calls its game clock a timebox', () => {
  const kanbanFacing = Object.keys(en).filter(
    (name) => /^phase\.kanban\.[a-z]+\.role\./.test(name) || name.startsWith('script.kanban.') || name.endsWith('.kanban'),
  ) as (keyof typeof en)[];
  for (const name of kanbanFacing) {
    assert.doesNotMatch(en[name], /(its|the) timebox|real event/, `en ${name}`);
    assert.doesNotMatch(ro[name], /în timebox|timebox-ul|evenimentului real/, `ro ${name}`);
  }
  assert.equal(en['phase.timeboxLabel.kanban'], 'Game clock');
  assert.equal(ro['phase.timeboxLabel.kanban'], 'Ceasul jocului');
});
