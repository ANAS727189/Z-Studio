import { deflateRawSync } from 'zlib';
import { decodeShare, encodeShare, MAX_TEXT_BYTES } from '../../client/src/utils/share.ts';

const link = (value, prefix = '#code=1.') =>
  prefix + deflateRawSync(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');

const program = { language: 'zmm', code: 'start\n  print("hi")\nend\n', input: '3 4\n' };

describe('share links', () => {
  test.each([
    ['a program with input', program],
    ['no input', { ...program, input: '' }],
    ['no code', { ...program, code: '' }],
    ['Hindi, emoji and accents', { ...program, code: 'print("नमस्ते 🚀 é")', input: 'दुनिया 👩‍👩‍👧' }],
    ['tabs, quotes and backslashes', { language: 'c', code: '\tprintf("\\n%s\\0");\r\n', input: '"\\' }],
    ['half of a surrogate pair', { ...program, code: 'a\ud83d' }],
    ['the largest code and input', { ...program, code: '"'.repeat(MAX_TEXT_BYTES), input: '\u0001'.repeat(MAX_TEXT_BYTES) }],
  ])('round trip: %s', async (_name, shared) => {
    const hash = await encodeShare(shared);
    expect(hash).toMatch(/^#code=1\.[\w-]+$/);
    expect(await decodeShare(hash)).toEqual(shared);
  });

  test('random code larger than one chunk survives', async () => {
    let seed = 1;
    const code = Array.from({ length: 60000 }, () => String.fromCharCode(33 + ((seed = (seed * 48271) % 2147483647) % 90))).join('');
    expect((await decodeShare(await encodeShare({ ...program, code }))).code).toBe(code);
  });

  test('code or input the server would refuse is not shared', async () => {
    expect(await encodeShare({ ...program, code: 'x'.repeat(MAX_TEXT_BYTES + 1) })).toBeNull();
    expect(await encodeShare({ ...program, input: 'é'.repeat(MAX_TEXT_BYTES / 2 + 1) })).toBeNull();
  });

  const good = link(program);
  test.each([
    ['nothing after the prefix', '#code='],
    ['no version', `#code=${good.slice('#code=1.'.length)}`],
    ['an unknown version', good.replace('1.', '2.')],
    ['a link that was cut off', good.slice(0, -8)],
    ['characters that are not base64url', `${good}!`],
    ['bytes that are not deflate', `#code=1.${Buffer.from('not compressed').toString('base64url')}`],
    ['compressed text that is not JSON', link('hello')],
    ['invalid UTF-8', `#code=1.${deflateRawSync(Buffer.from([0x22, 0xff, 0x22])).toString('base64url')}`],
    ['null', link(null)],
    ['an array', link(['zmm', 'code', ''])],
    ['an unknown language', link({ ...program, language: 'brainfuck' })],
    ['a language that is a built-in property', link({ ...program, language: 'constructor' })],
    ['__proto__ as language', link({ ...program, language: '__proto__' })],
    ['a language that is not text', link({ ...program, language: ['zmm'] })],
    ['code that is not text', link({ ...program, code: { toString: 'x' } })],
    ['missing input', link({ language: 'zmm', code: 'x' })],
    ['input that is not text', link({ ...program, input: 5 })],
    ['code over the limit', link({ ...program, code: 'x'.repeat(MAX_TEXT_BYTES + 1) })],
  ])('refuses %s', async (_name, hash) => {
    expect(await decodeShare(hash)).toBeNull();
  });

  test('only the known fields come out', async () => {
    const shared = await decodeShare(link('{"language":"zmm","code":"x","input":"","__proto__":{"a":1},"name":"../x"}'));
    expect(shared).toEqual({ language: 'zmm', code: 'x', input: '' });
    expect(shared.a).toBeUndefined();
  });

  test('a small link cannot expand without limit', async () => {
    const bomb = `#code=1.${deflateRawSync(Buffer.alloc(200 * 1024 * 1024), { level: 9 }).toString('base64url')}`;
    expect(bomb.length).toBeLessThan(300000);
    const before = process.memoryUsage().arrayBuffers;
    let peak = before;
    const timer = setInterval(() => { peak = Math.max(peak, process.memoryUsage().arrayBuffers); }, 1);
    expect(await decodeShare(bomb)).toBeNull();
    clearInterval(timer);
    expect(peak - before).toBeLessThan(20 * 1024 * 1024);
  });
});
