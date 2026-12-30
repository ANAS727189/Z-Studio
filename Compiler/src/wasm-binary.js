// The WebAssembly binary format: https://webassembly.github.io/spec/core/binary/
// Everything here turns into plain arrays of bytes.

export const F64 = 0x7c;
export const I64 = 0x7e;
export const I32 = 0x7f;
export const TEXT = 0x6f; // externref: a value that belongs to JavaScript
export const NOTHING = 0x40; // the type of a block without a result

export const OP = {
  unreachable: [0x00], block: [0x02], loop: [0x03], if: [0x04], else: [0x05], end: [0x0b],
  br: [0x0c], br_if: [0x0d], return: [0x0f], call: [0x10], drop: [0x1a],
  local_get: [0x20], local_set: [0x21], local_tee: [0x22], global_get: [0x23], global_set: [0x24],
  // The zero is the one table a program has.
  table_get: [0x25, 0], table_set: [0x26, 0],
  table_copy: [0xfc, 14, 0, 0], table_grow: [0xfc, 15, 0], table_size: [0xfc, 16, 0], table_fill: [0xfc, 17, 0],
  // The 3 says that addresses are multiples of 8, and the last zero is the one memory.
  f64_load: [0x2b, 3], f64_store: [0x39, 3],
  memory_size: [0x3f, 0], memory_grow: [0x40, 0], memory_copy: [0xfc, 10, 0, 0], memory_fill: [0xfc, 11, 0],
  i32_const: [0x41], f64_const: [0x44],
  i32_eqz: [0x45], i32_eq: [0x46], i32_ne: [0x47], i32_lt_s: [0x48], i32_gt_s: [0x4a], i32_gt_u: [0x4b],
  i32_le_s: [0x4c], i32_ge_s: [0x4e], i64_eqz: [0x50],
  f64_eq: [0x61], f64_ne: [0x62], f64_lt: [0x63], f64_gt: [0x64], f64_le: [0x65], f64_ge: [0x66],
  i32_add: [0x6a], i32_sub: [0x6b], i32_and: [0x71], i32_shl: [0x74],
  i64_rem_s: [0x81], i64_and: [0x83], i64_or: [0x84], i64_xor: [0x85],
  f64_abs: [0x99], f64_add: [0xa0], f64_sub: [0xa1], f64_mul: [0xa2], f64_div: [0xa3], f64_copysign: [0xa6],
  i32_trunc_f64_s: [0xaa], f64_convert_i32_u: [0xb8], f64_convert_i64_s: [0xb9], i64_trunc_sat_f64_s: [0xfc, 6]
};

// LEB128
export function unsigned(value) {
  const bytes = [];
  do {
    const rest = Math.floor(value / 128);
    bytes.push((value % 128) | (rest > 0 ? 128 : 0));
    value = rest;
  } while (value > 0);
  return bytes;
}

// LEB128 for a 32-bit integer
export function signed(value) {
  const bytes = [];
  for (;;) {
    const byte = value & 127;
    value >>= 7;
    const isLast = (value === 0 && !(byte & 64)) || (value === -1 && (byte & 64));
    bytes.push(isLast ? byte : byte | 128);
    if (isLast) return bytes;
  }
}

export const float64 = value => [...new Uint8Array(new Float64Array([value]).buffer)];

export const vector = items => [...unsigned(items.length), items].flat(2);

export const name = text => vector([...new TextEncoder().encode(text)]);

const sized = content => [unsigned(content.length), content].flat();

const section = (id, content) => [id, sized(content)].flat();

/** A function body: locals is a list of types, and code its instructions. */
export function functionBody(locals, code) {
  const groups = [];
  for (const type of locals) {
    if (groups.at(-1)?.type === type) groups.at(-1).count++;
    else groups.push({ type, count: 1 });
  }
  return sized([vector(groups.map(({ count, type }) => [...unsigned(count), type])), code, OP.end].flat());
}

export const functionType = (params, results) => [0x60, ...vector(params), ...vector(results)];

const limits = ({ min, max }) => [1, ...unsigned(min), ...unsigned(max)];

/**
 * Puts a module together. imports, globals and exports are encoded entries, functions are
 * { type, body }, memory and table are { min, max }, and custom is { name, bytes }.
 */
export function encodeModule({ types, imports, functions, table, memory, globals, exports, custom }) {
  return new Uint8Array([
    [0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0],
    section(1, vector(types)),
    section(2, vector(imports)),
    section(3, vector(functions.map(fn => fn.type))),
    section(4, vector([[TEXT, ...limits(table)]])),
    section(5, vector([limits(memory)])),
    section(6, vector(globals)),
    section(7, vector(exports)),
    section(10, vector(functions.map(fn => fn.body))),
    section(0, [name(custom.name), custom.bytes].flat())
  ].flat());
}
