import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { init, leave } from '../controller.ts';
import { store } from '../store.ts';
import { stubGlobals } from './support.ts';
import type { GlobalStubs } from './support.ts';

describe('init', () => {
  let stubs: GlobalStubs;

  afterEach(() => {
    leave();
    stubs.restore();
  });

  it('reads the language, starts the local mode the address asks for and runs only once', async () => {
    stubs = stubGlobals();
    (globalThis as unknown as { location: { search: string } }).location.search = '?local=1&framework=kanban';
    stubs.storage.set('lg-lang', 'en');
    await init();
    assert.equal(store.get().lang, 'en');
    assert.equal(store.get().mode, 'local');
    assert.equal(store.get().view?.framework, 'kanban');
    leave();
    await init();
    assert.equal(store.get().mode, null);
  });
});
