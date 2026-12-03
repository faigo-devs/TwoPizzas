import type { ComponentChildren } from 'preact';

export interface ActionBarProps {
  flow?: boolean;
  children?: ComponentChildren;
}

/**
 * The buttons that move a screen on, kept in view at the bottom of the window while the screen scrolls; with flow, a phone shows them in the page instead.
 */
export function ActionBar({ flow = false, children }: ActionBarProps) {
  return <div class={flow ? 'lg-actionbar lg-actionbar--flow' : 'lg-actionbar'}>{children}</div>;
}
