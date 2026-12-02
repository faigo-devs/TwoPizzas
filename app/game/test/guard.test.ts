import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLocalTransport } from '../local/transport.ts';
import { createTourTransport } from '../tour/transport.ts';
import type { TransportHandlers } from '../types.ts';

const note = (key: string): string => key;

function failing(errors: [string, boolean][]): TransportHandlers {
  return {
    onStatus: () => undefined,
    onView: () => {
      throw new Error('render');
    },
    onError: (code, fatal) => errors.push([code, fatal]),
  };
}

describe('a thrown error in the in-browser engine', () => {
  it('D-120: closes the local game with a fatal bad_request instead of throwing', () => {
    const errors: [string, boolean][] = [];
    const transport = createLocalTransport('scrum', failing(errors), () => note);
    try {
      assert.doesNotThrow(() => transport.start());
      assert.deepEqual(errors, [['bad_request', true]]);
    } finally {
      transport.close();
    }
  });

  it('D-120: closes the tour with a fatal bad_request instead of throwing', () => {
    const errors: [string, boolean][] = [];
    const transport = createTourTransport('kanban', failing(errors), () => note);
    try {
      transport.start();
      assert.doesNotThrow(() => transport.show?.('board'));
      assert.deepEqual(errors, [['bad_request', true]]);
    } finally {
      transport.close();
    }
  });
});
