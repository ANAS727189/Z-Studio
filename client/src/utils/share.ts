import { LANGUAGES, type LanguageKey } from '../lib/languages';

// A share link holds the program itself, after the # that browsers never send to a server:
//   #code=1.<base64url(deflate-raw(JSON of SharedCode))>
// The number is the format version, so old links can still be read if the format changes.
export interface SharedCode {
  language: LanguageKey;
  code: string;
  input: string;
}

export const SHARE_PREFIX = '#code=';
const VERSION = '1.';

export const MAX_TEXT_BYTES = 64 * 1024; // what the server accepts, for code and input each
const MAX_JSON_BYTES = 1024 * 1024; // room for both when every character needs a \u0000 escape
const CHUNK_BYTES = 1024;

const byteLength = (text: string) => new TextEncoder().encode(text).length;
const fits = ({ code, input }: SharedCode) => byteLength(code) <= MAX_TEXT_BYTES && byteLength(input) <= MAX_TEXT_BYTES;

function toBase64Url(bytes: Uint8Array): string {
  const binary = Array.from(bytes, byte => String.fromCharCode(byte)).join('');
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

const fromBase64Url = (text: string) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));

// Fed in small pieces, because one piece is always expanded in full, up to about 1000 times its size.
function chunked(bytes: Uint8Array<ArrayBuffer>): ReadableStream<BufferSource> {
  let offset = 0;
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return controller.close();
      controller.enqueue(bytes.subarray(offset, (offset += CHUNK_BYTES)));
    },
  });
}

async function readAll(stream: ReadableStream<Uint8Array>, limit = Infinity): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let length = 0;
  const reader = stream.getReader();
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    chunks.push(next.value);
    length += next.value.length;
    if (length > limit) {
      await reader.cancel();
      throw new RangeError('Too much data');
    }
  }
  const all = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.length;
  }
  return all;
}

// Null when the program is too long to run, so there is no point in sharing it.
export async function encodeShare({ language, code, input }: SharedCode): Promise<string | null> {
  const shared = { language, code, input };
  if (!fits(shared)) return null;
  const json = new TextEncoder().encode(JSON.stringify(shared));
  const compressed = await readAll(chunked(json).pipeThrough(new CompressionStream('deflate-raw')));
  return SHARE_PREFIX + VERSION + toBase64Url(compressed);
}

// Anyone can write a link, so nothing in it is trusted. Null when it is not a valid one.
export async function decodeShare(hash: string): Promise<SharedCode | null> {
  const start = SHARE_PREFIX + VERSION;
  if (!hash.startsWith(start)) return null;
  try {
    const compressed = fromBase64Url(hash.slice(start.length));
    const json = await readAll(chunked(compressed).pipeThrough(new DecompressionStream('deflate-raw')), MAX_JSON_BYTES);
    const { language, code, input } = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(json));
    if (typeof language !== 'string' || !Object.hasOwn(LANGUAGES, language)) return null;
    if (typeof code !== 'string' || typeof input !== 'string') return null;
    const shared = { language: language as LanguageKey, code, input };
    return fits(shared) ? shared : null;
  } catch {
    return null;
  }
}
