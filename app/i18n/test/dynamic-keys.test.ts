import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { MergeRules } from '../../../core/tasks/data.ts';
import { profileOf } from '../../game/framework.ts';
import type { Todo } from '../../game/screens/board.ts';
import { dictionaries } from '../index.ts';
import {
  agreementTypes,
  errorCodes,
  eventKinds,
  helpChoices,
  helpProposalIds,
  itemStatuses,
  observationIds,
  puzzleKinds,
  retroColumns,
} from './support.ts';

type Bound = Record<string, string>;
type Domain = readonly string[] | ((bound: Bound) => readonly string[]);

const app = fileURLToPath(new URL('../../', import.meta.url));
const frameworks = ['scrum', 'kanban'];
const themes = ['payments', 'accounts', 'notifications'];
const kinds = Object.keys(puzzleKinds);
const events = Object.keys(eventKinds);
const todoKinds: Record<Todo['kind'], true> = {
  switching: true,
  work: true,
  reviewing: true,
  openWork: true,
  openBlocked: true,
  openReview: true,
  join: true,
  takeReview: true,
  help: true,
  held: true,
  submitted: true,
  waitingPartner: true,
  pull: true,
  pullBacklog: true,
  startLimited: true,
  submitLimited: true,
};

const domains: Record<string, Domain> = {
  'view.framework': frameworks,
  framework: frameworks,
  fw: frameworks,
  'item.kind': kinds,
  "item?.kind ?? 'review'": kinds,
  'todo.kind': Object.keys(todoKinds),
  'phase.kind': events,
  event: events,
  'entry.event': events,
  'record.kind': events,
  'observation.id': Object.keys(observationIds),
  "status === 'todo' ? 'backlog' : status": Object.keys(itemStatuses).map((status) => (status === 'todo' ? 'backlog' : status)),
  'markerOf(item)': Object.keys(itemStatuses),
  'question.id': Object.keys(helpChoices),
  'proposal.id': helpProposalIds,
  'proposal.column': Object.keys(retroColumns),
  'entry.column': Object.keys(retroColumns),
  column: Object.keys(retroColumns),
  'part.rule': MergeRules,
  'slot.event': events,
  variant: ['1', '2'],
  'role.what': (bound) => profileOf(bound['view.framework'] === 'kanban' ? 'kanban' : 'scrum').roles.map((role) => role.what),
  theme: themes,
  'item.theme': themes,
  'goal.theme': themes,
  'toast.code': [...Object.keys(errorCodes), 'network'],
  failure: [...Object.keys(errorCodes), 'network', 'codeShape', 'load'],
  option: Object.keys(agreementTypes),
  'agreement.type': Object.keys(agreementTypes),
  'phase.half': ['1', '2'],
};

const coveredElsewhere: Record<string, string> = {
  'script.${view.framework}.${script.event}.${script.step}.${n}': 'dictionaries.test.ts: script lines are numbered without gaps',
  "tour.${step.id}.title${profile.tourTitleSuffixSteps.includes(step.id) ? profile.tourSuffix : ''}": 'tour.test.ts: every tour step has a title',
};

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'test' ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

function templatesIn(text: string): string[] {
  const locals = new Map<string, string>();
  for (const match of text.matchAll(/const (\w+) = `([^`]*)`;/g)) locals.set(match[1] as string, match[2] as string);
  return [...text.matchAll(/(?:key\(`([^`]*)`\)|framed\(`([^`]*)`,)/g)].map((match) =>
    (match[1] ?? match[2] ?? '').replace(/\$\{(\w+)\}/g, (whole, name: string) => locals.get(name) ?? whole),
  );
}

function expand(template: string, bound: Bound = {}): { keys: string[]; unknown: string[] } {
  const found = /\$\{([^}]*)\}/.exec(template);
  if (found === null) return { keys: [template], unknown: [] };
  const expression = found[1] as string;
  const domain = domains[expression];
  if (domain === undefined) return { keys: [], unknown: [expression] };
  const values = typeof domain === 'function' ? domain(bound) : domain;
  const keys: string[] = [];
  const unknown: string[] = [];
  for (const value of values) {
    const next = template.slice(0, found.index) + value + template.slice(found.index + found[0].length);
    const inner = expand(next, { ...bound, [expression]: value });
    keys.push(...inner.keys);
    unknown.push(...inner.unknown);
  }
  return { keys, unknown };
}

const all = sources(app).flatMap((path) => templatesIn(readFileSync(path, 'utf8')).map((template) => ({ file: relative(app, path), template })));

test('D-122: the scan finds the dynamic copy keys', () => {
  assert.ok(all.length > 60, `only ${all.length} templates found`);
});

test('D-122: every placeholder of a dynamic copy key has a known set of values', () => {
  const unknown = all.flatMap(({ file, template }) =>
    template in coveredElsewhere ? [] : expand(template).unknown.map((expression) => `${file}: \${${expression}} in ${template}`),
  );
  assert.deepEqual(unknown, []);
});

test('D-122: every expansion of a dynamic copy key exists in both dictionaries', () => {
  const missing = new Set<string>();
  for (const { file, template } of all) {
    if (template in coveredElsewhere) continue;
    for (const key of expand(template).keys) {
      if (!(key in dictionaries.en) || !(key in dictionaries.ro)) missing.add(`${file}: ${key}`);
    }
  }
  assert.deepEqual([...missing], []);
});
