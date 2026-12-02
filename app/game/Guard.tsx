import type { ComponentChildren } from 'preact';
import { useEffect, useErrorBoundary } from 'preact/hooks';
import type { Translate } from '../i18n/index.ts';
import { Button } from '../ui/Button.tsx';
import { Panel } from '../ui/Hero.tsx';
import { crashed } from './controller.ts';

/**
 * Catches a render error below it: a game in progress is closed and the start screen shows the error, the seat kept; an error on the start screen offers a reload.
 */
export function Guard({ inGame, t, children }: { inGame: boolean; t: Translate; children: ComponentChildren }) {
  const [error, reset] = useErrorBoundary();
  const failed = error !== undefined;
  useEffect(() => {
    if (!failed || !inGame) return;
    crashed();
    reset();
  }, [failed, inGame]);
  if (!failed) return <>{children}</>;
  if (inGame) return null;
  return (
    <Panel>
      <p role="alert">{t('error.bad_request')}</p>
      <div class="lg-cluster">
        <Button variant="primary" size="md" onClick={() => location.reload()}>
          {t('shell.retry')}
        </Button>
      </div>
    </Panel>
  );
}
