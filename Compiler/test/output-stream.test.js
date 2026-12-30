import { createOutputStream, MAX_OUTPUT } from '../../client/src/utils/outputStream.ts';

function stream() {
  const sent = [];
  const clock = { ms: 0 };
  let cuts = 0;
  const output = createOutputStream({ onText: t => sent.push(t), onCut: () => cuts++, now: () => clock.ms });
  return { ...output, sent, clock, cuts: () => cuts };
}

describe('output of a running program', () => {
  test('each write is sent at once, since nothing can send it later', () => {
    const s = stream();
    s.write('a\n');
    expect(s.sent).toEqual(['a\n']);
    s.write('b\n');
    expect(s.sent).toEqual(['a\n', 'b\n']);
  });

  test('a printing loop is joined into far fewer messages, and nothing is lost', () => {
    const s = stream();
    for (let i = 0; i < 200_000; i++) {
      s.clock.ms = i / 2000; // 2000 prints each millisecond
      s.write('x\n');
    }
    s.flush();
    expect(s.sent.length).toBeLessThan(7_000);
    expect(s.sent.join('')).toBe('x\n'.repeat(200_000));
  });

  test('prints are sent at once again after a pause', () => {
    const s = stream();
    for (let i = 0; i < 30_000; i++) s.write('x');
    s.clock.ms = 10_000;
    s.write('late');
    expect(s.sent.at(-1).endsWith('late')).toBe(true);
  });

  test('stops at the limit and says so once', () => {
    const s = stream();
    s.write('a'.repeat(MAX_OUTPUT - 1));
    expect(s.cuts()).toBe(0);
    s.write('bcd');
    s.write('e');
    s.flush();
    expect(s.sent.join('')).toBe(`${'a'.repeat(MAX_OUTPUT - 1)}b`);
    expect(s.cuts()).toBe(1);
  });

  test('output of exactly the limit is not cut', () => {
    const s = stream();
    s.write('a'.repeat(MAX_OUTPUT));
    expect(s.cuts()).toBe(0);
    s.write('b');
    expect(s.cuts()).toBe(1);
  });

  test('never cuts an emoji in half', () => {
    const s = stream();
    s.write('a'.repeat(MAX_OUTPUT - 1));
    s.write('🚀');
    expect(s.sent.join('')).toBe('a'.repeat(MAX_OUTPUT - 1));
    expect(s.cuts()).toBe(1);
  });
});
