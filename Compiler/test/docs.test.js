import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { run, LLI } from './helpers.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Every complete program shown to readers must really work.
const examples = ['Readme.md', 'docs/zmm-lang.md'].flatMap(file => {
  const blocks = fs.readFileSync(path.join(root, file), 'utf8').matchAll(/```[^\n]*\n(start\n[\s\S]*?)```/g);
  return [...blocks].map((m, i) => [`${file} example ${i + 1}`, m[1]]);
});

describe.skipIf(!LLI)('documentation examples', () => {
  test('were found', () => expect(examples.length).toBeGreaterThan(15));

  test.each(examples)('%s', (_name, source) => {
    const r = run(source, { stdin: '3 4 1' });
    expect(r.errors).toBeUndefined();
    expect(r.stderr).toBe('');
    if (source.includes('print')) expect(r.stdout).not.toBe('');
  });
});
