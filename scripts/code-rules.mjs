import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RegexBefore = new Set([...'(,=:[!&|?{};+-*%<>~^']);
const RegexKeywords = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'yield', 'await', 'instanceof']);
const ParenKeywords = new Set(['if', 'while', 'for', 'with']);
const Directive = /^\s*(@ts-expect-error|@ts-ignore|@ts-nocheck|eslint-disable|eslint-enable|prettier-ignore|#region|#endregion|<reference )/;
const Skipped = new Set(['node_modules', 'dist', '.astro', '.qa', '.wrangler', '.git', '.remember', '.claude']);
const Scripted = new Set(['.ts', '.tsx', '.mjs', '.js', '.cjs']);

/**
 * Splits script source into its comments, skipping strings, template literals, regular expressions and, with jsx set, JSX text.
 */
export function scriptComments(source, jsx = false) {
  const comments = [];
  const braces = [];
  const parens = [];
  let i = 0;
  let last = '';
  let word = '';
  const line = (at) => source.slice(0, at).split('\n').length;
  const regexAllowed = () => last === '' || last === 'k' || RegexBefore.has(last) || (last === 'w' && RegexKeywords.has(word));
  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1];
    const mode = braces.at(-1);
    if (mode === 'jsxtext') {
      if (c === '{') {
        braces.push('code');
        last = '{';
      } else if (c === '<' && next === '/') {
        const close = source.indexOf('>', i);
        i = close === -1 ? source.length : close;
        braces.pop();
        last = 'v';
      } else if (c === '<') {
        braces.push('jsxtag');
      }
      i += 1;
      continue;
    }
    if (mode === 'jsxtag' && c === '>') {
      if (source[i - 1] === '/') braces.pop();
      else braces[braces.length - 1] = 'jsxtext';
      last = 'v';
      i += 1;
      continue;
    }
    if (jsx && c === '<' && regexAllowed() && /[A-Za-z>]/.test(next ?? '')) {
      braces.push('jsxtag');
      i += 1;
      continue;
    }
    if (c === '/' && next === '/') {
      const end = source.indexOf('\n', i);
      const stop = end === -1 ? source.length : end;
      comments.push({ kind: 'line', text: source.slice(i + 2, stop), line: line(i), start: i, end: stop });
      i = stop;
      continue;
    }
    if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      const stop = end === -1 ? source.length : end + 2;
      comments.push({ kind: source[i + 2] === '*' && source[i + 3] !== '/' ? 'doc' : 'block', text: source.slice(i, stop), line: line(i), start: i, end: stop });
      i = stop;
      continue;
    }
    if (c === '"' || c === "'") {
      i += 1;
      while (i < source.length && source[i] !== c && source[i] !== '\n') i += source[i] === '\\' ? 2 : 1;
      i += 1;
      last = 'v';
      continue;
    }
    if (c === '`' || (c === '}' && braces.at(-1) === 'template')) {
      if (c === '}') braces.pop();
      i += 1;
      while (i < source.length && source[i] !== '`' && !(source[i] === '$' && source[i + 1] === '{')) i += source[i] === '\\' ? 2 : 1;
      if (source[i] === '$') {
        braces.push('template');
        i += 2;
        last = '{';
        continue;
      }
      i += 1;
      last = 'v';
      continue;
    }
    if (c === '/' && regexAllowed()) {
      let inClass = false;
      i += 1;
      while (i < source.length && source[i] !== '\n') {
        if (source[i] === '\\') i += 1;
        else if (source[i] === '[') inClass = true;
        else if (source[i] === ']') inClass = false;
        else if (source[i] === '/' && !inClass) break;
        i += 1;
      }
      i += 1;
      while (/[a-z]/i.test(source[i] ?? '')) i += 1;
      last = 'v';
      continue;
    }
    if (c === '{') braces.push('code');
    if (c === '}') braces.pop();
    if (/[A-Za-z_$0-9]/.test(c)) {
      let j = i;
      while (/[A-Za-z_$0-9]/.test(source[j] ?? '')) j += 1;
      word = source.slice(i, j);
      last = 'w';
      i = j;
      continue;
    }
    if (c === '(') parens.push(last === 'w' && ParenKeywords.has(word));
    if (!/\s/.test(c)) {
      last = c === ')' ? (parens.pop() ? 'k' : 'v') : c === ']' ? 'v' : c;
      word = '';
    }
    i += 1;
  }
  return comments;
}

function astroScripts(source) {
  const front = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const bodies = front ? [{ text: front[1], offset: 1 }] : [];
  const pattern = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
  pattern.lastIndex = front ? front[0].length : 0;
  for (let found = pattern.exec(source); found; found = pattern.exec(source)) {
    const start = found.index + found[0].indexOf('>') + 1;
    bodies.push({ text: found[1], offset: source.slice(0, start).split('\n').length - 1 });
  }
  return bodies;
}

function documentsExport(text, comment) {
  if (/^\s*export\b/.test(text.slice(comment.end))) return true;
  if (!/[ \t]/.test(text[comment.start - 1] ?? '')) return false;
  const owner = [...text.slice(0, comment.start).matchAll(/^[A-Za-z@].*$/gm)].at(-1)?.[0] ?? '';
  return /^export\s+(default\s+)?(abstract\s+)?(class|interface)\b/.test(owner);
}

function sentences(text) {
  return text
    .replace(/\b(e\.g|i\.e|etc|vs)\./g, '$1')
    .split(/(?<=[.?!])\s+(?=[A-Z`'"(])/)
    .filter((part) => part.trim().length > 0).length;
}

function docProblems(comment) {
  const lines = comment.text.split('\n');
  if (lines.length < 3 || lines[0].trim() !== '/**' || lines.at(-1).trim() !== '*/') return ['doc comment not in multi-line layout'];
  const body = lines
    .slice(1, -1)
    .map((own) => own.replace(/^\s*\*\s?/, ''))
    .filter((own) => !own.startsWith('@'))
    .join(' ')
    .trim();
  if (body.length === 0) return [];
  return sentences(body) > 2 ? ['doc comment longer than two sentences'] : [];
}

/**
 * The broken code rules of one file: prose comments, doc comments out of shape, and debugging leftovers.
 */
export function codeProblems(path, source) {
  const problems = [];
  const at = (line, message) => problems.push({ line, message });
  const ext = extname(path);
  const unix = path.split(sep).join('/');
  if (Scripted.has(ext) || ext === '.astro') {
    const jsx = ext === '.tsx';
    const bodies = ext === '.astro' ? astroScripts(source) : [{ text: source, offset: 0 }];
    for (const body of bodies) {
      for (const raw of scriptComments(body.text, jsx)) {
        const comment = { ...raw, line: raw.line + body.offset };
        if (comment.kind === 'doc') {
          for (const message of docProblems(comment)) at(comment.line, message);
          if (!documentsExport(body.text, comment)) at(comment.line, 'doc comment not on an exported symbol');
          continue;
        }
        if (comment.kind === 'line' && (comment.text.startsWith('/') || Directive.test(comment.text))) {
          if (/^\s*@ts-(ignore|nocheck)/.test(comment.text)) at(comment.line, 'ts-ignore or ts-nocheck');
          continue;
        }
        if (comment.start === 0 && body.offset === 0 && comment.text.startsWith('!')) continue;
        at(comment.line, `prose comment: ${comment.text.trim().slice(0, 60)}`);
      }
    }
    const lines = source.split('\n');
    lines.forEach((text, index) => {
      if (/\bdebugger\s*;?\s*$/.test(text)) at(index + 1, 'debugger');
      if ((ext === '.ts' || ext === '.tsx') && /(:\s*any\b(?!\s+\w)|\bas any\b|<any>)/.test(text)) at(index + 1, 'any type');
      const logs = !unix.startsWith('scripts/') && unix !== 'worker/src/index.ts' && !unix.includes('/scripts/');
      if (logs && /\bconsole\.(log|debug|info|warn|error)\(/.test(text)) at(index + 1, 'console call outside the log port');
    });
  }
  if (ext === '.astro' || ext === '.html' || unix.endsWith('web.config')) {
    source.split('\n').forEach((text, index) => {
      if (text.includes('<!--')) at(index + 1, 'html comment');
    });
  }
  if (ext === '.css') {
    for (const comment of scriptComments(source)) at(comment.line, `css comment: ${comment.text.slice(0, 60)}`);
  }
  if (ext === '.yml' || ext === '.yaml' || ext === '.toml' || unix.endsWith('.htaccess')) {
    source.split('\n').forEach((text, index) => {
      if (/^\s*#/.test(text) || /\s#\s/.test(text.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""'))) at(index + 1, 'config comment');
    });
  }
  return problems;
}

const CodeFile = /(\.(ts|tsx|mjs|js|cjs|astro|css|yml|yaml|toml)|web\.config|\.htaccess)$/;

/**
 * Every code file under the root, without dependencies, build output and local notes.
 */
export function codeFiles(root) {
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      if (Skipped.has(entry.name)) return [];
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return walk(path);
      return CodeFile.test(entry.name) ? [path] : [];
    });
  return walk(root);
}

/**
 * The problems of every code file in the repository, as "path:line message" lines.
 */
export function repositoryProblems(root) {
  return codeFiles(root).flatMap((path) =>
    codeProblems(relative(root, path), readFileSync(path, 'utf8')).map(({ line, message }) => `${relative(root, path).split(sep).join('/')}:${line} ${message}`),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.argv[2] ?? process.cwd();
  const found = repositoryProblems(root);
  for (const problem of found) console.log(problem);
  console.log(`code-rules: ${found.length} problem(s)`);
  process.exitCode = found.length > 0 ? 1 : 0;
}
