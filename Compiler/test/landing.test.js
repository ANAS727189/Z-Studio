import fs from 'fs';
import { compile } from '../src/compile.js';

const card = fs.readFileSync(new URL('../../client/src/components/landing/LanguageCard.tsx', import.meta.url), 'utf8');
const rules = [...card.matchAll(/^ {2}\['(.*?)', '/gm)].map(match => match[1]);

test('every line of the language card on the landing page is valid Z--', () => {
  expect(rules.length).toBeGreaterThan(5);
  const { diagnostics } = compile(`start\nlet x = 1\nlet age = 1\n${rules.join('\n')}\nend`);
  expect(diagnostics).toEqual([]);
});
