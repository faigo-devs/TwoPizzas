import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dictionaries } from '../index.ts';

type Lang = 'en' | 'ro';

const filler: Record<Lang, readonly string[]> = {
  en: [
    'delve', 'seamless', 'seamlessly', 'robust', 'leverage', 'elevate', 'empower', 'journey', 'game-changer', 'game changer',
    'cutting-edge', 'tapestry', 'testament', 'embark', 'dive into', 'deep dive', 'harness', 'foster', 'crucial', 'vital',
    'essential', 'simply', 'truly', 'incredibly', 'amazing', 'awesome', 'exciting', 'super', 'very', 'actually',
    'basically', 'literally', 'not only', 'not just', 'whether you', "let's", 'in conclusion', 'unleash', 'supercharge',
    'effortless', 'effortlessly', 'powerful', 'ultimate', 'perfect', 'key takeaway', 'navigate', 'landscape', 'realm',
    'synergy', 'meaningful', 'valuable insights', 'streamline', 'holistic', 'paradigm', 'world-class', 'best-in-class',
    'next-level', 'revolutionize', 'transformative', 'unparalleled', "it's important to note", "it's worth noting",
    "in today's", 'fast-paced', 'ever-evolving', 'plethora', 'myriad', 'bustling', 'vibrant', 'intricate', 'pivotal',
    'comprehensive', 'showcase', 'underscore', 'resonate', 'delves', 'delved', 'delving', 'leveraging', 'empowering',
    'fostering', 'harnessing', 'navigating', 'showcasing', 'underscores', 'resonates', 'elevating', 'unlocking the',
  ],
  ro: [
    'nu doar', 'nu numai', 'ci și', 'esențial', 'esențială', 'crucial', 'crucială', 'vital', 'vitală', 'călătorie',
    'călătoria', 'experiență unică', 'fără efort', 'de neuitat', 'captivant', 'captivantă', 'practic,', 'pur și simplu',
    'cu adevărat', 'foarte', 'extrem de', 'super', 'incredibil', 'incredibilă', 'minunat', 'minunată', 'perfect',
    'perfectă', 'puternic', 'puternică', 'suprem', 'supremă', 'hai să', 'în concluzie', 'peisaj', 'peisajul', 'tărâm',
    'sinergie', 'fascinant', 'fascinantă', 'revoluționar', 'revoluționară', 'inovator', 'inovatoare', 'valoros',
    'valoroasă', 'semnificativ', 'semnificativă', 'merită menționat', 'este important de reținut', 'în era', 'în lumea de azi',
    'o multitudine', 'holistic', 'vibrant', 'transformator', 'de ultimă generație', 'la un alt nivel',
  ],
};

const keysOf = (lang: Lang): [string, string][] => Object.entries(dictionaries[lang] as Record<string, string>);

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

test('D-124: no filler words or phrases of generated text in either language', () => {
  for (const lang of ['en', 'ro'] as const) {
    const pattern = new RegExp(`(?<![\\p{L}-])(${filler[lang].map(escape).join('|')})(?![\\p{L}-])`, 'iu');
    for (const [key, value] of keysOf(lang)) {
      const match = pattern.exec(value);
      assert.equal(match, null, `${lang} ${key} says "${match?.[0]}"`);
    }
  }
});

test('D-124: no em dash, emoji, stacked punctuation or three dots', () => {
  for (const lang of ['en', 'ro'] as const) {
    for (const [key, value] of keysOf(lang)) {
      assert.ok(!value.includes('—'), `${lang} ${key} has an em dash`);
      assert.ok(!/\p{Extended_Pictographic}/u.test(value), `${lang} ${key} has an emoji`);
      assert.ok(!/[!?]{2,}/u.test(value), `${lang} ${key} stacks punctuation`);
      assert.ok(!value.includes('...'), `${lang} ${key} has three dots`);
    }
  }
});

test('D-124: no word is written twice in a row', () => {
  for (const lang of ['en', 'ro'] as const) {
    for (const [key, value] of keysOf(lang)) {
      const plain = value
        .replace(/\{\w+\}/gu, ' 0 ')
        .replace(/\{\w+,\s*(plural|select),/gu, ' | ')
        .replace(/(=\d+|zero|one|two|few|many|other)\s*\{/gu, ' | ')
        .replace(/[{}]/gu, ' | ');
      const match = /(?<!\p{L})(\p{L}+)\s+\1(?!\p{L})/iu.exec(plain);
      assert.equal(match, null, `${lang} ${key} repeats "${match?.[1]}"`);
    }
  }
});
