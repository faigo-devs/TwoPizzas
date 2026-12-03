import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const core = fileURLToPath(new URL('..', import.meta.url));
const Declaration = /^(import |export |function |async function |class |interface |type |const |\}|\)|\]|\/\*\*)/;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'test' ? [] : sources(full);
    return entry.name.endsWith('.ts') ? [full] : [];
  });
}

function undeclared(text: string): string[] {
  return text.split('\n').filter((line) => /^\S/.test(line) && !Declaration.test(line));
}

test('D-133: the guard finds top-level statements that are not declarations', () => {
  assert.deepEqual(undeclared('const a = new Map();\nexport function f() {\n  a.set(1, 2);\n}\n'), []);
  assert.deepEqual(undeclared('const a = new Map();\na.set(1, 2);\nregister(a);\nlet cache = 0;\nfor (const x of []) x;\n'), ['a.set(1, 2);', 'register(a);', 'let cache = 0;', 'for (const x of []) x;']);
});

test('D-133: the core has no load-time effect, so the build may drop what nobody imports (D-127)', () => {
  const found = sources(core).flatMap((file) => undeclared(readFileSync(file, 'utf8')).map((line) => `${file}: ${line}`));
  assert.deepEqual(found, []);
});
