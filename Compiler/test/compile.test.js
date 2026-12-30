import fs from 'fs';
import { compile } from '../src/compile.js';

describe('compile', () => {
  test('returns every stage of a valid program', () => {
    const r = compile('start\nlet x = 1\nprint(x)\nend\n');
    expect(r.diagnostics).toEqual([]);
    expect(r.tokens[0]).toEqual({ type: 'START', text: 'start', line: 1, column: 1 });
    expect(r.ast.statements).toHaveLength(2);
    expect(r.ir).toContain('define i32 @main()');
    expect(r.c).toContain('int main(void)');
  });

  test.each([
    ['lexer', 'start\nlet a = @\nend', { line: 2, column: 9 }],
    ['parser', 'start\nprint(1\nend', { line: 2, column: 8 }],
    ['analyzer', 'start\nprint(b)\nend', { line: 2, column: 7 }],
  ])('locates %s errors', (_stage, source, where) => {
    const { diagnostics, ir } = compile(source);
    expect(ir).toBeNull();
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject(where);
    expect(diagnostics[0].message).not.toMatch(/line \d/);
  });

  test('only depends on files that work in a browser', () => {
    const files = [
      'compile', 'frontend', 'lexer', 'token', 'parser', 'range', 'suggest', 'ast', 'analyzer', 'visitor', 'llvm',
      'wasm', 'wasm-binary', 'wasm-runtime', 'wasm-number', 'wasm-text'
    ];
    for (const file of files) {
      const source = fs.readFileSync(new URL(`../src/${file}.js`, import.meta.url), 'utf8');
      expect(source).not.toMatch(/from ['"](?!\.\/)/);
      expect(source).not.toMatch(/\b(process\.|Buffer\b|require\()/);
    }
  });
});

test('does not rely on class names, which minifiers change', () => {
  for (const file of fs.readdirSync(new URL('../src/', import.meta.url))) {
    expect(fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'), file).not.toMatch(/constructor\??\.name/);
  }
  expect(compile('start\nprint(1)\nend').ast.statements[0].kind).toBe('PrintNode');
});

test('long programs compile', () => {
  const { diagnostics, ir, c } = compile(`start\nlet a = [0]\n${'a[0]++\n'.repeat(20000)}end`);
  expect(diagnostics).toEqual([]);
  expect(ir).not.toBeNull();
  expect(c).not.toBeNull();
});
