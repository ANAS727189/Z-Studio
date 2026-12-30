// PLACEHOLDER so the client can be built in parallel. Replaced by the real backend.
// Knows only: print("literal"), a loop on 1 == 1 (never ends, printing if it contains a
// print), and crash() style failures via a line containing a[9].
export function runWasm(wasm, { write }) {
  const lines = new TextDecoder().decode(wasm).split('\n');
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i].match(/print\("(.*?)"\)/)?.[1];
    if (/while 1 == 1/.test(lines[i])) {
      const inner = lines[i + 1].match(/print\("(.*?)"\)/)?.[1];
      for (;;) if (inner !== undefined) write(`${inner}\n`);
    }
    if (/a\[9\]/.test(lines[i])) {
      return { error: `Runtime error at line ${i + 1}: index 9 is out of bounds for a (size 1)` };
    }
    if (text !== undefined) write(`${text}\n`);
  }
  return { error: null };
}
