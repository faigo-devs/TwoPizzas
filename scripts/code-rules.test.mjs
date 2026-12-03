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

test('D-124: inline scripts of an astro page are scanned', () => {
  const page = '---\nconst a = 1;\n---\n<p>x</p>\n<script is:inline>\n  const b = 2; // note\n  const u = "//";\n</script>\n<script src="/x.js"></script>\n';
  assert.deepEqual(found('a.astro', page), ['6 prose comment: note']);
  assert.deepEqual(found('a.astro', '---\n---\n<script>\n  /* hidden */\n</script>\n'), ['4 prose comment: /* hidden */']);
});

test('D-124: a doc comment belongs on an exported symbol or a member of an exported class or interface', () => {
  assert.deepEqual(found('a.ts', '/**\n * Helper.\n */\nfunction f() {}\n'), ['1 doc comment not on an exported symbol']);
  assert.deepEqual(found('a.ts', '/**\n * Helper.\n */\nexport async function f() {}\n/**\n * Value.\n */\nexport default class A {}\n'), []);
  assert.deepEqual(found('a.ts', 'export class A {\n  /**\n   * Member.\n   */\n  get(): number {\n    return 1;\n  }\n}\n'), []);
  assert.deepEqual(found('a.ts', 'export interface I {\n  /**\n   * Field.\n   */\n  a: number;\n}\n'), []);
  assert.deepEqual(found('a.ts', 'class A {\n  /**\n   * Member.\n   */\n  get(): number {\n    return 1;\n  }\n}\n'), ['2 doc comment not on an exported symbol']);
  assert.deepEqual(found('a.ts', 'export function f() {\n  /**\n   * Inner.\n   */\n  function g() {}\n}\n'), ['2 doc comment not on an exported symbol']);
});

test('D-124: regex versus division decides from context', () => {
  assert.deepEqual(found('a.ts', 'if (x) /a\/\/b/.test(y);\nwhile (x) /c\/\/d/.test(y);\n'), []);
  assert.deepEqual(found('a.ts', 'const f = () => {\n  return /a\/\/b/;\n};\n'), []);
  assert.deepEqual(found('a.ts', 'const d = a / b / c; // tail\n'), ['1 prose comment: tail']);
  assert.deepEqual(found('a.ts', 'const d = (a + b) / 2 / (c); // tail\n'), ['1 prose comment: tail']);
  assert.deepEqual(found('a.ts', 'const d = f(x) / 2; // tail\nconst e = y[0] / 2; // more\n'), ['1 prose comment: tail', '2 prose comment: more']);
  assert.deepEqual(found('a.ts', 'const r = x.split(/[/]/); // tail\n'), ['1 prose comment: tail']);
});

test('D-124: JSX text with an apostrophe neither hides nor invents a comment', () => {
  assert.deepEqual(found('a.tsx', "const p = <p>don't</p>; // tail\n"), ['1 prose comment: tail']);
  assert.deepEqual(found('a.tsx', "const p = <p>don't</p>;\n/* hidden */\nconst q = 1;\n"), ['2 prose comment: /* hidden */']);
  assert.deepEqual(found('a.tsx', "const p = <p>don't</p>; const z = <p>it's</p>; /* hid */\n"), ['1 prose comment: /* hid */']);
  assert.deepEqual(found('a.tsx', 'const p = <a href="http://x.y/z">see http://x.y // here</a>;\n'), []);
  assert.deepEqual(found('a.tsx', "const p = <div>{items.map((i) => <b key={i}>it's {i}</b>)}</div>; // tail\n"), ['1 prose comment: tail']);
  assert.deepEqual(found('a.tsx', "const p = (\n  <>\n    <p>don't</p>\n    {/* inside */}\n  </>\n);\n"), ['4 prose comment: /* inside */']);
  assert.deepEqual(found('a.tsx', 'const n = a < b; // tail\nconst m = a < c && d > e; // more\n'), ['1 prose comment: tail', '2 prose comment: more']);
});

test('D-124: the repository keeps the code rules', () => {
  assert.deepEqual(repositoryProblems(root), []);
});
