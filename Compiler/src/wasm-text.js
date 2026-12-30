// Text while a program runs. Strings are UTF-8 bytes like in the other backends, so that
// comparing them, and cutting input off at 1023 bytes, comes out the same. A short one is a
// JavaScript string with one byte per character. A long one is a LongText, because building it
// from JavaScript strings could take gigabytes before anything noticed.

const LONG = 1024;
// The longest string a program may build, and how much it may copy into long strings in total.
// Memory is only counted, never given back, which is also how the LLVM backend works. There
// 512 MB is all a program gets on the server, and it copies at least as much.
const MAX_LENGTH = 64 * 1024 * 1024;
const MAX_COPIED = 512 * 1024 * 1024;

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { ignoreBOM: true });

/** Bytes start to end of a buffer. Buffers have spare room, so adding to either end is cheap. */
class LongText {
  constructor(buffer, start, end) {
    this.buffer = buffer; // { bytes, start, end }, where start and end are the part in use
    this.start = start;
    this.end = end;
  }

  get length() {
    return this.end - this.start;
  }
}

export class OutOfMemory extends Error {}

export const encode = text => encoder.encode(text);

export function fromBytes(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 4096) text += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return text;
}

// Writes a string into bytes from position.
function put(text, bytes, position) {
  if (isLong(text)) bytes.set(toBytes(text), position);
  else for (let i = 0; i < text.length; i++) bytes[position + i] = text.charCodeAt(i);
}

function toBytes(text) {
  if (isLong(text)) return text.buffer.bytes.subarray(text.start, text.end);
  const bytes = new Uint8Array(text.length);
  put(text, bytes, 0);
  return bytes;
}

/** What to show for a string. Bytes that are not valid UTF-8 become U+FFFD. */
export const toReadable = text => decoder.decode(toBytes(text));

export const isLong = text => text instanceof LongText;

/** Below, at or above 0, like strcmp. */
export function compare(a, b) {
  if (a === b) return 0;
  if (!isLong(a) && !isLong(b)) return a < b ? -1 : 1;
  const [left, right] = [toBytes(a), toBytes(b)];
  const shared = Math.min(left.length, right.length);
  for (let i = 0; i < shared; i++) {
    if (left[i] !== right[i]) return left[i] - right[i];
  }
  return left.length - right.length;
}

/** Returns a function that joins two strings, counting the memory of one run. */
export function createConcat() {
  let copied = 0;

  return (a, b) => {
    const length = a.length + b.length;
    if (length < LONG) return a + b;
    if (length > MAX_LENGTH) throw new OutOfMemory();
    return append(a, b) || prepend(a, b) || copy(a, b, length);
  };

  function copy(a, b, length) {
    copied += length;
    if (copied > MAX_COPIED) throw new OutOfMemory();
    // Adding a little to a long string usually happens again.
    const room = Math.min(a.length, b.length) * 8 < length ? length >> 1 : 0;
    const buffer = { bytes: new Uint8Array(length + 2 * room), start: room, end: room + length };
    put(a, buffer.bytes, room);
    put(b, buffer.bytes, room + a.length);
    return new LongText(buffer, buffer.start, buffer.end);
  }
}

// These two extend a buffer in place when nothing else has used the room next to the string.
function append(a, b) {
  if (!isLong(a) || a.end !== a.buffer.end || a.end + b.length > a.buffer.bytes.length) return null;
  put(b, a.buffer.bytes, a.end);
  a.buffer.end += b.length;
  return new LongText(a.buffer, a.start, a.buffer.end);
}

function prepend(a, b) {
  if (!isLong(b) || b.start !== b.buffer.start || a.length > b.start) return null;
  put(a, b.buffer.bytes, b.start - a.length);
  b.buffer.start -= a.length;
  return new LongText(b.buffer, b.buffer.start, b.end);
}
