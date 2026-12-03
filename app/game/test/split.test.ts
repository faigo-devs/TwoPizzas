import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { en } from '../../i18n/en.ts';
import { ro } from '../../i18n/ro.ts';

const app = fileURLToPath(new URL('../../', import.meta.url));
const Engine = /\/(?:local\/(?:transport|room|bots)|tour\/(?:transport|script))\.ts'/;
const StaticImport = /^(?:import|export)\s[^;]*?from\s+'([^']+)'/gm;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return ['test', 'local'].includes(entry.name) ? [] : sources(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

test('D-127: outside the engine itself, nothing in the page imports the practice engine statically', () => {
  const engineFiles = new Set(['script.ts', 'transport.ts'].map((name) => join(app, 'game', 'tour', name)));
  for (const file of sources(app)) {
    if (engineFiles.has(file)) continue;
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(StaticImport)) {
      const statement = match[0];
      if (/^import\s+type\s/.test(statement)) continue;
      assert.equal(Engine.test(`'${match[1]}'`), false, `${file} imports ${match[1]} statically`);
    }
  }
});

test('D-127: the controller loads the tour and the practice game on demand', () => {
  const controller = readFileSync(join(app, 'game', 'controller.ts'), 'utf8');
  assert.ok(controller.includes("import('./local/transport.ts')"));
  assert.ok(controller.includes("import('./tour/transport.ts')"));
  assert.ok(controller.includes("store.set({ startError: 'load', busy: null })"));
});

test('D-127: the build treats the pure core as free of load-time effects, so the engine leaves the first load', () => {
  const astro = readFileSync(join(app, '..', 'astro.config.mjs'), 'utf8');
  assert.ok(astro.includes("new URL('./core/', import.meta.url)"));
  assert.ok(astro.includes('moduleSideEffects: (id) => !id.replace('));
});

test('D-127: a failed load says to reload, in both languages', () => {
  const start = readFileSync(join(app, 'game', 'screens', 'Start.tsx'), 'utf8');
  assert.ok(/failure === 'load' \? \([\s\S]*?location\.reload\(\)/.test(start));
  assert.match(en['error.load'], /reload the page/);
  assert.match(ro['error.load'], /reîncarci pagina/);
});
