import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { codeProblems, repositoryProblems } from './code-rules.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function found(path, source) {
  return codeProblems(path, source).map(({ line, message }) => `${line} ${message}`);
}

test('D-124: a prose comment is found in every syntax', () => {
  assert.deepEqual(found('a.ts', 'const x = 1; // explains x\n'), ['1 prose comment: explains x']);
  assert.deepEqual(found('a.ts', 'const d = a / b / c;\nconst e = (x) / 2; // tail\n'), ['2 prose comment: tail']);
  assert.deepEqual(found('a.tsx', 'try { go(); } catch { /* fine */ }\n'), ['1 prose comment: /* fine */']);
  assert.deepEqual(found('a.css', '.a { color: red; } /* why */\n'), ['1 css comment: /* why */']);
  assert.deepEqual(found('a.yml', 'on:\n  push: # note\n  run: echo "a # b"\n# top\n'), ['2 config comment', '4 config comment']);
  assert.deepEqual(found('a.astro', '---\n// note\nconst a = 1;\n---\n<!-- markup -->\n<p>a // b</p>\n'), ['2 prose comment: note', '5 html comment']);
});

test('D-124: strings, templates, regular expressions and directives are not comments', () => {
  assert.deepEqual(found('a.ts', 'const u = "https://x.y/z";\nconst r = /a\\/\\/b/g;\nconst t = `${"//"}/*`;\n'), []);
  assert.deepEqual(found('a.ts', 'const r = s.replace(/\\/\\*/g, "");\nconst q = x.split("//");\n'), []);
  assert.deepEqual(found('a.ts', '// @ts-expect-error wrong on purpose\nconst a: number = "x";\n/// <reference types="node" />\n'), []);
  assert.deepEqual(found('scripts/a.mjs', '#!/usr/bin/env node\nconsole.log("ok");\n'), []);
});

test('D-124: a doc comment is multi-line and at most two sentences', () => {
  assert.deepEqual(found('a.ts', '/** One line. */\nexport const a = 1;\n'), ['1 doc comment not in multi-line layout']);
  assert.deepEqual(found('a.ts', '/**\n * One. Two. Three.\n */\nexport const a = 1;\n'), ['1 doc comment longer than two sentences']);
  assert.deepEqual(found('a.ts', '/**\n * One sentence, e.g. this one. Two.\n * @param a the value.\n */\nexport function f(a) {}\n'), []);
});

test('D-124: debugging leftovers are found', () => {
  assert.deepEqual(found('a.tsx', 'const v = x as any;\nconsole.log(v);\ndebugger;\n// @ts-ignore\n'), [
    '4 ts-ignore or ts-nocheck',
    '1 any type',
    '2 console call outside the log port',
    '3 debugger',
  ]);
  assert.deepEqual(found('worker/src/index.ts', 'console.log(line);\n'), []);
});

test('D-124: the repository keeps the code rules', () => {
  assert.deepEqual(repositoryProblems(root), []);
});
