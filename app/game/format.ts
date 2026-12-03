import type { Framework, ItemView, Phase, PlayerView, PublicPlayer, TimedPhase } from '../../core/index.ts';
import { dictionaries, type Key, type Translate } from '../i18n/index.ts';
import { goalThemeOf } from './framework.ts';
import { store } from './store.ts';
import type { AvatarProps } from '../ui/Avatar.tsx';
import type { ItemStatus } from '../ui/Status.tsx';

export function key(value: string): Key {
  return value as Key;
}

/**
 * The Kanban variant of a copy key in a Kanban session when the dictionary has one, otherwise the key itself.
 */
export function framed(base: string, framework: Framework): Key {
  const variant = `${base}.kanban`;
  return key(framework === 'kanban' && variant in dictionaries.en ? variant : base);
}

/**
 * Minutes and seconds as mm:ss, rounded up so that the last second still shows 00:01.
 */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function playerName(player: PublicPlayer, t: Translate): string {
  return player.name ?? t('common.player', { n: player.seat });
}

export function facilitatorRole(view: PlayerView, t: Translate): string {
  return t(key(`role.facilitator.${view.framework}`));
}

export function facilitatorRoleDef(view: PlayerView, t: Translate): string {
  return t(key(`role.facilitator.${view.framework}.def`));
}

/**
 * Who facilitates from the second iteration on, told on that iteration's planning card; null on every other card.
 */
export function roleHandover(view: PlayerView, phase: TimedPhase, t: Translate): string | null {
  if (phase.kind !== 'plan' || phase.iteration < 2) return null;
  const facilitator = view.players.find((player) => player.id === view.facilitatorId);
  if (facilitator === undefined) return null;
  if (facilitator.id === view.selfId) return t(framed('phase.handover.self', view.framework), { n: phase.iteration });
  return t(framed('phase.handover.other', view.framework), { n: phase.iteration, name: playerName(facilitator, t) });
}

export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * The id and name of every item of one theme, in backlog order.
 */
export function itemsOfTheme(view: { items: ItemView[] }, theme: string): { id: string; subject: string }[] {
  return view.items.filter((item) => item.theme === theme).map((item) => ({ id: item.id, subject: item.subject }));
}

/**
 * How many items of one theme are still in the Product Backlog and how many are already selected for the Sprint.
 */
export function themeCount(view: { items: ItemView[] }, theme: string): { left: number; selected: number } {
  const own = view.items.filter((item) => item.theme === theme);
  return { left: own.filter((item) => item.status === 'backlog').length, selected: own.filter((item) => item.status === 'todo').length };
}

export function named(text: string, item: ItemView): string {
  return `${text}: ${item.id} ${item.subject}`;
}

export function clockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString(store.get().lang, { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function avatarOf(player: PublicPlayer, view: PlayerView, t: Translate): AvatarProps {
  return {
    name: playerName(player, t),
    number: player.seat,
    colour: player.seat - 1,
    you: player.id === view.selfId,
    facilitator: player.id === view.facilitatorId,
    disconnected: !player.connected,
    awayLabel: player.pausedUntil === null ? undefined : t('pause.awayUntil', { time: clockTime(player.pausedUntil) }),
    roleLabels: { facilitator: facilitatorRole(view, t), you: t('common.you'), disconnected: t('role.disconnected') },
  };
}

export function phaseName(view: PlayerView, t: Translate): string {
  const phase = view.phase;
  if (phase.kind === 'lobby') return t('lobby.title');
  if (phase.kind === 'summary') return t('summary.title');
  return t(key(`phase.${view.framework}.${phase.kind}.name`));
}

export function screenKey(phase: Phase): string {
  if (phase.kind === 'lobby' || phase.kind === 'summary') return phase.kind;
  const half = phase.kind === 'work' ? phase.half : 0;
  return `${phase.kind}:${phase.iteration}:${half}:${phase.step}`;
}

export function themeOf(view: PlayerView, item: ItemView, t: Translate): { theme: string; goalTheme: boolean; goalLabel: string } {
  const goal = goalThemeOf(view);
  return { theme: t(key(`item.theme.${item.theme}`)), goalTheme: goal === item.theme, goalLabel: t('goal.themeMark') };
}

export function titleIdOf(item: ItemView): string {
  return `lg-item-${item.id.replace(/\W/g, '')}`;
}

export function itemLabels(t: Translate) {
  return {
    value: t('item.label.value'),
    estimate: t('item.label.estimate'),
    workers: t('item.label.workers'),
    reviewer: t('item.label.reviewer'),
    noEstimate: t('item.label.noEstimate'),
  };
}

export function markerOf(item: ItemView): ItemStatus {
  if (item.status === 'backlog' || item.status === 'todo') return 'todo';
  if (item.status === 'doing') return item.blocked ? 'blocked' : item.waitingForPair ? 'waiting' : 'doing';
  if (item.status === 'review') return 'review';
  return 'done';
}

export function statusText(item: ItemView, t: Translate): string {
  if (item.status === 'backlog') return t('item.status.backlog');
  return t(key(`item.status.${markerOf(item)}`));
}

export function minutes(ms: number, t: Translate): string {
  return t('common.minutes', { count: Math.round(ms / 60_000) });
}
