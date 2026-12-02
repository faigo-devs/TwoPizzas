import assert from 'node:assert/strict';
import { config } from '../config.ts';
import { createRoom, nextDeadline, reduce, viewFor } from '../machine/index.ts';
import type {
  Action,
  Agreement,
  ItemAction,
  ClientAction,
  PlayerId,
  KanbanPlayerView,
  Phase,
  PlayerView,
  PuzzleResponse,
  Puzzle,
  ReduceResult,
  ScrumPlayerView,
  RoomState,
  WorkItem,
} from '../types.ts';
import { testSecret } from './support.ts';

export interface Room {
  state: RoomState;
  now: number;
  checks: boolean;
  rightsEvery?: boolean;
  phases: string[];
  actions: number;
  record?: Action[];
}

export function label(state: RoomState): string {
  const phase = state.phase;
  if (phase.kind === 'lobby' || phase.kind === 'summary') return phase.kind;
  if (phase.kind === 'work') return `work${phase.iteration}.${phase.half}`;
  return `${phase.kind}${phase.iteration}`;
}

export function phaseOf(room: Room): Phase {
  return room.state.phase;
}

export function stepOf(room: Room): string {
  const phase = room.state.phase;
  return phase.kind === 'lobby' || phase.kind === 'summary' ? '' : phase.step;
}

export function pid(index: number): PlayerId {
  return `p${index + 1}`;
}

export function newRoom(options: { seed?: number; nameSeed?: number; framework?: 'scrum' | 'kanban'; players?: number } = {}): Room {
  const seed = options.seed ?? 7654321;
  const room: Room = {
    state: createRoom({ code: 'BCDFG', framework: options.framework ?? 'scrum', secret: testSecret(seed), nameSeed: options.nameSeed ?? Number.parseInt(testSecret(`name:${seed}`).slice(0, 8), 16), now: 1_000 }),
    now: 1_000,
    checks: true,
    phases: ['lobby'],
    actions: 0,
  };
  for (let index = 0; index < (options.players ?? 0); index += 1) {
    server(room, { type: 'server.join', playerId: pid(index), name: null, now: room.now });
  }
  return room;
}

export function scrumViewOf(state: RoomState, playerId: string, now: number): ScrumPlayerView {
  const view = viewFor(state, playerId, now);
  assert.ok(view.framework === 'scrum');
  return view;
}

export function kanbanViewOf(state: RoomState, playerId: string, now: number): KanbanPlayerView {
  const view = viewFor(state, playerId, now);
  assert.ok(view.framework === 'kanban');
  return view;
}

function allViews(room: Room): PlayerView[] {
  return room.state.players.map((player) => viewFor(room.state, player.id, room.now));
}

function jsonOf(value: unknown): string {
  return JSON.stringify(value);
}

export function assertNoLeak(state: RoomState, view: PlayerView): void {
  const text = jsonOf(view);
  assert.ok(!/"(answer|puzzle|seed|secret|nameSeed|rng|size|fullPart|dependencyPart|parts|token|defect)"/u.test(text), 'forbidden key in view');
  assert.ok(!new RegExp(`(?<![0-9])${state.nameSeed}(?![0-9])`, 'u').test(text), 'name seed in view');
  for (const value of [state.secret, ...state.items.map((item) => item.seed)]) assert.ok(!text.includes(value), 'secret in view');
  const workspace = view.workspace;
  if (workspace !== null && workspace.part !== null) {
    const item = state.items.find((own) => own.id === workspace.itemId);
    assert.ok(item !== undefined && item.puzzle !== null, 'workspace part without a puzzle');
    if (workspace.mode === 'work') {
      const index = item.workers.indexOf(view.selfId);
      assert.ok(index >= 0, 'work part shown to a player who is not a worker');
      assert.deepEqual(workspace.part, item.puzzle.parts[index] ?? item.puzzle.parts[0], 'work part is not the viewer own');
    } else {
      assert.equal(item.reviewer, view.selfId, 'review part shown to a player who is not the reviewer');
      assert.deepEqual(workspace.part, item.puzzle.fullPart, 'review part is not the full part');
    }
  }
  const revealed = new Set(state.iterations.flatMap((iteration) => iteration.verdicts.slice(0, iteration.verdictsRevealed).map((verdict) => verdict.itemId)));
  for (const item of view.items) {
    if (item.outcome !== null) assert.ok(revealed.has(item.id), `outcome of ${item.id} before its reveal`);
  }
  const inspect = view.inspect;
  if (inspect !== null && state.phase.kind === 'inspect') {
    const step = state.phase.step;
    if (view.framework === 'scrum' && 'goalMet' in inspect && step !== 'result' && step !== 'feedback') {
      assert.deepEqual([inspect.goalMet, inspect.valueDelivered, inspect.goalBonus, inspect.velocity], [null, null, null, null], 'Sprint result before its step');
    }
    if (view.framework === 'kanban' && 'flow' in inspect && step !== 'flow' && step !== 'comparison') {
      assert.deepEqual([inspect.valueDelivered, inspect.flow], [null, null], 'flow metrics before their step');
    }
  }
  const allowed = new Set<string>();
  if (workspace?.part) allowed.add(jsonOf(workspace.part));
  if (view.workspace?.submission) allowed.add(jsonOf(view.workspace.submission));
  for (const held of view.held) allowed.add(jsonOf(held.part));
  for (const item of state.items) {
    if (item.puzzle === null) continue;
    const secrets = [...item.puzzle.parts, item.puzzle.dependencyPart, item.puzzle.fullPart, item.puzzle.answer];
    for (const secret of secrets) {
      if (secret === null) continue;
      const json = jsonOf(secret);
      if (!allowed.has(json)) assert.ok(!text.includes(json), `view leaks a part of ${item.id}`);
    }
  }
  for (const iteration of state.iterations) {
    for (const note of iteration.retro.notes) {
      if (note.authorId !== view.selfId && !iteration.retro.revealed) {
        assert.ok(!text.includes(note.text), 'view leaks a hidden note');
      }
    }
  }
}

const ItemActions: Record<ItemAction, ClientAction> = {
  'item.take': { type: 'item.take', itemId: '' },
  'item.leave': { type: 'item.leave', itemId: '' },
  'item.open.work': { type: 'item.open', itemId: '', mode: 'work' },
  'item.open.review': { type: 'item.open', itemId: '', mode: 'review' },
  'item.take_review': { type: 'item.take_review', itemId: '' },
  'help.promise': { type: 'help.promise', itemId: '' },
  'help.withdraw': { type: 'help.withdraw', itemId: '' },
};

export function assertItemRights(room: Room, view: PlayerView): void {
  for (const own of view.items) {
    for (const [name, template] of Object.entries(ItemActions) as [ItemAction, ClientAction][]) {
      const action = { ...template, itemId: own.id } as ClientAction;
      const result = reduce(room.state, { ...action, playerId: view.selfId, now: room.now });
      assert.equal(result.ok, own.actions.includes(name), `${name} on ${own.id} by ${view.selfId}`);
    }
  }
}

export function checkInvariants(room: Room): void {
  assert.deepEqual(structuredClone(room.state), room.state);
  const board = room.state.phase.kind === 'work' || room.state.phase.kind === 'daily';
  for (const view of allViews(room)) {
    assertNoLeak(room.state, view);
    if (board && (room.rightsEvery === true || room.actions % 11 === 0)) assertItemRights(room, view);
  }
}

function settle(room: Room, result: ReduceResult, action: Action): ReduceResult {
  if (!result.ok) return result;
  room.record?.push(action);
  room.state = result.state;
  room.actions += 1;
  const current = label(room.state);
  if (room.phases[room.phases.length - 1] !== current) room.phases.push(current);
  if (room.checks) checkInvariants(room);
  return result;
}

export function server(room: Room, action: Action): ReduceResult {
  return settle(room, reduce(room.state, action), action);
}

export function tryAct(room: Room, playerId: PlayerId, action: ClientAction): ReduceResult {
  const before = JSON.stringify(room.state);
  const stamped: Action = { ...action, playerId, now: room.now };
  const result = settle(room, reduce(room.state, stamped), stamped);
  if (!result.ok) assert.equal(JSON.stringify(room.state), before, 'a refused action changed the state');
  return result;
}

export function act(room: Room, playerId: PlayerId, action: ClientAction): RoomState {
  const result = tryAct(room, playerId, action);
  assert.ok(result.ok, `${action.type} by ${playerId} refused: ${result.ok ? '' : result.code}`);
  return room.state;
}

export function advanceTo(room: Room, time: number): void {
  for (let guard = 0; guard < 1000; guard += 1) {
    const due = nextDeadline(room.state);
    if (due === null || due > time) break;
    room.now = due;
    server(room, { type: 'server.deadline', now: due });
  }
  room.now = Math.max(room.now, time);
}

export function wait(room: Room, ms: number): void {
  advanceTo(room, room.now + ms);
}

export function facilitator(room: Room): PlayerId {
  const id = room.state.facilitatorId;
  assert.ok(id !== null);
  return id;
}

export function host(room: Room): PlayerId {
  const id = room.state.hostId;
  assert.ok(id !== null);
  return id;
}

export function item(room: Room, id: string): WorkItem {
  const found = room.state.items.find((own) => own.id === id);
  assert.ok(found !== undefined, `no item ${id}`);
  return found;
}

export function answerOf(puzzle: Puzzle): PuzzleResponse {
  return JSON.parse(JSON.stringify(puzzle.answer)) as PuzzleResponse;
}

export function wrongResponse(puzzle: Puzzle): PuzzleResponse {
  if (puzzle.kind === 'review') return { kind: 'review', keys: [] };
  if (puzzle.kind === 'order') return { kind: 'order', order: [...puzzle.answer.order].reverse() };
  if (puzzle.kind === 'incident') return { kind: 'incident', action: 'nothing' };
  return { kind: 'merge', values: puzzle.answer.values.map((value) => value + 1) };
}

export interface TeamStyle {
  careful: boolean;
  wrongMod: number;
  wipLimit: number;
  pullCount: number;
  slowPlanMs: number;
  agreement: Agreement | null;
  secondAgreement: Agreement | null;
  helpBlocked: boolean;
  limits: { inProgress: number | null; review: number | null };
  noteText: (index: number) => string;
}

export const defaultStyle: TeamStyle = {
  careful: true,
  wrongMod: 0,
  wipLimit: 3,
  pullCount: 4,
  slowPlanMs: 0,
  agreement: { type: 'wip_limit', max: 2 },
  secondAgreement: { type: 'free', text: 'keep it small' },
  helpBlocked: true,
  limits: { inProgress: 3, review: 3 },
  noteText: (index) => `note from player ${index + 1}`,
};

export const kanbanStyle: TeamStyle = {
  ...defaultStyle,
  agreement: { type: 'wip_limits_set' },
};

export function playLobby(room: Room, count: number): void {
  for (let index = room.state.players.length; index < count; index += 1) {
    server(room, { type: 'server.join', playerId: pid(index), name: `Player ${index + 1}`, now: room.now });
  }
  act(room, host(room), { type: 'lobby.start' });
}

export function begin(room: Room): void {
  wait(room, 1000);
  act(room, facilitator(room), { type: 'phase.begin' });
}

function playReplenishment(room: Room, style: TeamStyle): void {
  const players = room.state.players.map((player) => player.id);
  assert.equal(stepOf(room), 'replenish');
  const pool = room.state.items.filter((own) => own.status === 'backlog');
  const chosen = pool.slice(0, Math.min(style.pullCount, config.kanban.readyMax));
  for (const own of chosen) act(room, players[0] as PlayerId, { type: 'plan.pull', itemId: own.id });
  if (style.slowPlanMs > 0) wait(room, style.slowPlanMs);
  act(room, facilitator(room), { type: 'phase.advance' });
  if (stepOf(room) === 'limits') {
    act(room, facilitator(room), { type: 'plan.set_limits', ...style.limits });
    act(room, facilitator(room), { type: 'phase.advance' });
  }
}

export function playPlanning(room: Room, style: TeamStyle): void {
  begin(room);
  const phase = room.state.phase;
  assert.equal(phase.kind, 'plan');
  if (room.state.framework === 'kanban') {
    playReplenishment(room, style);
    return;
  }
  const players = room.state.players.map((player) => player.id);
  const iteration = room.state.iterations[room.state.iterations.length - 1];
  assert.ok(iteration !== undefined);
  if (room.state.phase.kind === 'plan' && room.state.phase.step === 'goal') {
    for (const player of players) act(room, player, { type: 'plan.goal_vote', theme: iteration.goalOptions[0] ?? 'payments' });
    act(room, facilitator(room), { type: 'plan.goal_confirm' });
  }
  let first = true;
  while (room.state.phase.kind === 'plan' && room.state.phase.step === 'estimate') {
    const current = room.state.iterations[room.state.iterations.length - 1]?.poker;
    assert.ok(current !== undefined && current !== null);
    const cards = config.poker.cards;
    players.forEach((player, index) => {
      const card = cards[(index + Number(current.itemId.slice(1))) % 4] ?? 1;
      act(room, player, { type: 'plan.poker_vote', card });
    });
    if (first) {
      first = false;
      act(room, facilitator(room), { type: 'plan.poker_revote' });
      players.forEach((player) => act(room, player, { type: 'plan.poker_vote', card: 3 }));
    }
    act(room, facilitator(room), { type: 'plan.poker_record', estimate: null });
    if (room.state.items.filter((own) => own.estimate !== null).length >= style.pullCount + 2) {
      act(room, facilitator(room), { type: 'plan.estimation_stop' });
    }
  }
  const backlog = room.state.items.filter((own) => own.status === 'backlog');
  for (const own of backlog.slice(0, style.pullCount)) act(room, players[0] as PlayerId, { type: 'plan.pull', itemId: own.id });
  if (style.slowPlanMs > 0) wait(room, style.slowPlanMs);
  act(room, facilitator(room), { type: 'phase.advance' });
}

function moveBot(room: Room, id: PlayerId, style: TeamStyle): boolean {
  const state = room.state;
  const player = state.players.find((own) => own.id === id);
  assert.ok(player !== undefined);
  const open = player.open;
  if (open !== null) {
    const target = item(room, open.itemId);
    if (room.now < open.readyAt) return false;
    if (open.mode === 'review' && target.status === 'review' && target.reviewer === id) {
      const right = target.puzzle !== null && target.submission !== null && isRight(target);
      const verdict = style.careful && !right ? 'changes' : 'lgtm';
      act(room, id, { type: 'item.verdict', itemId: target.id, verdict });
      return true;
    }
    if (open.mode === 'work' && target.status === 'doing' && target.puzzle !== null && target.workers.includes(id)) {
      if (reviewFull(state)) {
        act(room, id, { type: 'item.close' });
        return true;
      }
      const number = Number(target.id.slice(1));
      const wrong = style.wrongMod > 0 && number % style.wrongMod === 0 && target.changesRequested === 0;
      const response = wrong ? wrongResponse(target.puzzle) : answerOf(target.puzzle);
      act(room, id, { type: 'item.submit', itemId: target.id, response });
      return true;
    }
    act(room, id, { type: 'item.close' });
    return true;
  }
  const reviewable = state.items.find((own) => own.status === 'review' && own.reviewer === null && !own.workers.includes(id));
  if (reviewable !== undefined) {
    act(room, id, { type: 'item.take_review', itemId: reviewable.id });
    return true;
  }
  const claimed = state.items.find((own) => own.status === 'review' && own.reviewer === id);
  if (claimed !== undefined) {
    act(room, id, { type: 'item.open', itemId: claimed.id, mode: 'review' });
    return true;
  }
  const mine = state.items.find((own) => own.status === 'doing' && own.workers.includes(id) && own.puzzle !== null);
  if (mine !== undefined) {
    act(room, id, { type: 'item.open', itemId: mine.id, mode: 'work' });
    return true;
  }
  const waiting = state.items.find((own) => own.status === 'doing' && own.workers.length < own.workersNeeded && !own.workers.includes(id));
  if (waiting !== undefined) {
    act(room, id, { type: 'item.take', itemId: waiting.id });
    return true;
  }
  const doing = state.items.filter((own) => own.status === 'doing').length;
  const todo = state.items.find((own) => own.status === 'todo');
  if (todo !== undefined && doing < style.wipLimit && !inProgressFull(state)) {
    act(room, id, { type: 'item.take', itemId: todo.id });
    return true;
  }
  return false;
}

function limitsOf(state: RoomState): { inProgress: number | null; review: number | null } {
  const iteration = state.iterations[state.iterations.length - 1];
  return iteration?.wipLimits ?? { inProgress: null, review: null };
}

function inProgressFull(state: RoomState): boolean {
  const limit = limitsOf(state).inProgress;
  return limit !== null && state.items.filter((own) => own.status === 'doing').length >= limit;
}

function reviewFull(state: RoomState): boolean {
  const limit = limitsOf(state).review;
  return limit !== null && state.items.filter((own) => own.status === 'review').length >= limit;
}

function isRight(target: WorkItem): boolean {
  if (target.puzzle === null || target.submission === null) return false;
  return JSON.stringify(target.puzzle.answer) === JSON.stringify(target.submission);
}

export function playHalf(room: Room, style: TeamStyle, ids?: PlayerId[]): void {
  const players = ids ?? room.state.players.map((player) => player.id);
  const startLabel = label(room.state);
  for (let guard = 0; guard < 2000 && label(room.state) === startLabel; guard += 1) {
    for (const id of players) {
      if (label(room.state) !== startLabel) break;
      moveBot(room, id, style);
    }
    wait(room, 2000);
  }
}

export function playWork(room: Room, style: TeamStyle): void {
  begin(room);
  playHalf(room, style);
  assert.equal(room.state.phase.kind, 'daily');
  begin(room);
  const blocked = room.state.items.filter((own) => own.status === 'doing' && own.dependency && own.puzzle !== null);
  const players = room.state.players.map((player) => player.id);
  if (style.helpBlocked) {
    for (const own of blocked) {
      const helper = players.find((id) => !own.workers.includes(id));
      if (helper !== undefined) act(room, helper, { type: 'help.promise', itemId: own.id });
    }
  }
  wait(room, 30_000);
  act(room, players[players.length - 1] as PlayerId, { type: 'daily.end' });
  playHalf(room, style);
}

export function playInspect(room: Room): void {
  begin(room);
  const fac = facilitator(room);
  while (room.state.phase.kind === 'inspect' && room.state.phase.step === 'increment') {
    const iteration = room.state.iterations[room.state.iterations.length - 1];
    assert.ok(iteration !== undefined);
    if (iteration.verdictsRevealed < iteration.verdicts.length) act(room, fac, { type: 'inspect.reveal' });
    else act(room, fac, { type: 'phase.advance' });
  }
  while (room.state.phase.kind === 'inspect') act(room, fac, { type: 'phase.advance' });
}

export function playRetro(room: Room, style: TeamStyle): void {
  begin(room);
  const fac = facilitator(room);
  const players = room.state.players.map((player) => player.id);
  if (room.state.phase.kind === 'retro' && room.state.phase.step === 'previous') act(room, fac, { type: 'phase.advance' });
  players.forEach((id, index) => {
    act(room, id, { type: 'retro.note_add', column: 'went_well', text: style.noteText(index) });
    act(room, id, { type: 'retro.note_add', column: 'try', text: `try ${style.noteText(index)}` });
  });
  act(room, players[0] as PlayerId, { type: 'retro.help_start' });
  act(room, fac, { type: 'retro.reveal' });
  const notes = room.state.iterations[room.state.iterations.length - 1]?.retro.notes ?? [];
  players.forEach((id, index) => {
    const first = notes[index % notes.length];
    const second = notes[(index + 1) % notes.length];
    if (first !== undefined) act(room, id, { type: 'retro.vote', noteId: first.id });
    if (second !== undefined) act(room, id, { type: 'retro.vote', noteId: second.id });
  });
  act(room, fac, { type: 'phase.advance' });
  const iteration = room.state.iterations[room.state.iterations.length - 1]?.iteration;
  const agreement = iteration === 1 ? style.agreement : style.secondAgreement;
  if (agreement !== null) act(room, fac, { type: 'retro.choose_action', agreement });
  act(room, fac, { type: 'phase.advance' });
}

export function playIteration(room: Room, style: TeamStyle): void {
  playPlanning(room, style);
  playWork(room, style);
  playInspect(room);
  playRetro(room, style);
}

export function playGame(options: {
  players: number;
  seed: number;
  style?: Partial<TeamStyle>;
  checks?: boolean;
  rightsEvery?: boolean;
  framework?: 'scrum' | 'kanban';
}): Room {
  const framework = options.framework ?? 'scrum';
  const style: TeamStyle = { ...(framework === 'kanban' ? kanbanStyle : defaultStyle), ...options.style };
  const room = newRoom({ seed: options.seed, players: 1, framework });
  room.checks = options.checks ?? true;
  room.rightsEvery = options.rightsEvery ?? false;
  playLobby(room, options.players);
  playIteration(room, style);
  playIteration(room, style);
  return room;
}

export const ExpectedPhases = [
  'lobby',
  'plan1',
  'work1.1',
  'daily1',
  'work1.2',
  'inspect1',
  'retro1',
  'plan2',
  'work2.1',
  'daily2',
  'work2.2',
  'inspect2',
  'retro2',
  'summary',
];

export function startedRoom(players: number, seed: number, checks = true, framework: 'scrum' | 'kanban' = 'scrum'): Room {
  const room = newRoom({ seed, players: 1, framework });
  room.checks = checks;
  playLobby(room, players);
  return room;
}

export function planCustom(room: Room, pick: (backlog: WorkItem[]) => string[]): void {
  begin(room);
  const everyone = room.state.players.map((player) => player.id);
  const iteration = room.state.iterations[room.state.iterations.length - 1];
  assert.ok(iteration !== undefined);
  if (room.state.phase.kind === 'plan' && room.state.phase.step === 'goal') {
    for (const id of everyone) act(room, id, { type: 'plan.goal_vote', theme: iteration.goalOptions[0] ?? 'payments' });
    act(room, facilitator(room), { type: 'plan.goal_confirm' });
  }
  if (room.state.phase.kind === 'plan' && room.state.phase.step === 'estimate') {
    act(room, facilitator(room), { type: 'plan.estimation_stop' });
  }
  const ids = pick(room.state.items.filter((own) => own.status === 'backlog'));
  for (const id of ids) act(room, everyone[0] as PlayerId, { type: 'plan.pull', itemId: id });
  act(room, facilitator(room), { type: 'phase.advance' });
}

export function sprintRunning(players: number, seed: number, pick: (backlog: WorkItem[]) => string[], checks = true): Room {
  const room = startedRoom(players, seed, checks);
  planCustom(room, pick);
  begin(room);
  return room;
}

export function finishSprint(room: Room): void {
  const startLabel = label(room.state);
  const second = startLabel.endsWith('.2');
  if (!second) {
    wait(room, config.timeboxMs.workHalf);
    begin(room);
    act(room, facilitator(room), { type: 'daily.end' });
  }
  wait(room, config.timeboxMs.workHalf);
}

export function revealAll(room: Room): void {
  begin(room);
  const fac = facilitator(room);
  while (room.state.phase.kind === 'inspect' && room.state.phase.step === 'increment') {
    const iteration = room.state.iterations[room.state.iterations.length - 1];
    assert.ok(iteration !== undefined);
    if (iteration.verdictsRevealed < iteration.verdicts.length) act(room, fac, { type: 'inspect.reveal' });
    else act(room, fac, { type: 'phase.advance' });
  }
}

export function secondSprint(agreement: Agreement | null, pick: (backlog: WorkItem[]) => string[], players = 4): Room {
  const fresh = startedRoom(players, 4040404, false);
  const style: TeamStyle = { ...defaultStyle, agreement, pullCount: 3 };
  playPlanning(fresh, style);
  playWork(fresh, style);
  playInspect(fresh);
  playRetro(fresh, style);
  planCustom(fresh, pick);
  begin(fresh);
  return fresh;
}
