import fs from 'fs';
import { fileURLToPath } from 'url';
import { run, LLI } from './helpers.js';

// The programs in the editor's Examples panel, checked against test/examples/<id>.txt.
const programs = fileURLToPath(new URL('../../client/src/examples/', import.meta.url));
const expected = fileURLToPath(new URL('./examples/', import.meta.url));
const examples = JSON.parse(fs.readFileSync(`${programs}examples.json`, 'utf8'));
const idsIn = (dir, extension) =>
  fs.readdirSync(dir).filter(f => f.endsWith(extension)).map(f => f.slice(0, -extension.length)).sort();

test('every example is listed once and has an expected output', () => {
  const ids = examples.map(e => e.id).sort();
  expect(idsIn(programs, '.zmm')).toEqual(ids);
  expect(idsIn(expected, '.txt')).toEqual(ids);
  for (const { name, about } of examples) expect(name && about).toBeTruthy();
});

describe.each([['llvm', LLI], ['wasm', true]])('examples with the %s backend', (backend, enabled) => {
  test.skipIf(!enabled).each(examples)('$id', ({ id, input = '' }) => {
    const source = fs.readFileSync(`${programs}${id}.zmm`, 'utf8');
    const r = run(source, { stdin: input, backend });
    expect(r.errors).toBeUndefined();
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
    expect(r.stdout).toBe(fs.readFileSync(`${expected}${id}.txt`, 'utf8'));

    // The panel lists an input for exactly the programs that read one.
    expect(/\binput\(/.test(source)).toBe(input !== '');
  });
});
