import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { init, leave } from '../controller.ts';
import { store } from '../store.ts';
import { stubGlobals } from './support.ts';
import type { GlobalStubs } from './support.ts';

describe('D-130: opening a shared room link', () => {
  let stubs: GlobalStubs;

  afterEach(() => {
    leave();
    stubs.restore();
    delete (globalThis as { history?: unknown }).history;
  });

  it('joins the linked room and drops the code from the address bar', async () => {
    stubs = stubGlobals();
    Object.assign((globalThis as unknown as { location: object }).location, { pathname: '/', hash: '#room=bcdfg' });
    const replaced: string[] = [];
    (globalThis as unknown as { history: object }).history = {
      replaceState: (_state: unknown, _title: string, url: string) => {
        replaced.push(url);
      },
    };
    await init();
    assert.deepEqual(replaced, ['/']);
    assert.equal(store.get().mode, 'remote');
    assert.equal(stubs.sockets.length, 1);
    assert.ok(stubs.sockets[0]?.url.includes('BCDFG'));
  });
});
