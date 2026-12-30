// Number formatting and parsing that follow C, because the other backends use printf and scanf.

const SIGNIFICANT_DIGITS = 10;

// printf("%.10g")
export function formatIndex(x) {
  if (Number.isNaN(x)) return 'nan';
  const sign = x < 0 || Object.is(x, -0) ? '-' : '';
  const size = Math.abs(x);
  if (size === Infinity) return `${sign}inf`;

  const { digits, exponent } = roundToDigits(size);
  const significant = digits.replace(/0+$/, '') || '0';
  if (exponent < -4 || exponent >= SIGNIFICANT_DIGITS) {
    const power = String(Math.abs(exponent)).padStart(2, '0');
    return `${sign}${withPoint(significant, 1)}e${exponent < 0 ? '-' : '+'}${power}`;
  }
  if (exponent < 0) return `${sign}0.${'0'.repeat(-exponent - 1)}${significant}`;
  return sign + withPoint(significant.padEnd(exponent + 1, '0'), exponent + 1);
}

// Whole numbers print without decimals, others with up to 10 significant digits.
export function formatNumber(x) {
  return Number.isInteger(x) && Math.abs(x) < 1e15 ? String(x) : formatIndex(x);
}

function withPoint(digits, position) {
  return digits.length > position ? `${digits.slice(0, position)}.${digits.slice(position)}` : digits;
}

function scientific(x, digits) {
  const [mantissa, exponent] = x.toExponential(digits - 1).split('e');
  return { digits: mantissa.replace('.', ''), exponent: Number(exponent) };
}

// JavaScript rounds 0.5 up and C rounds it to the even digit, so exact ties need care.
function roundToDigits(x) {
  const longer = scientific(x, SIGNIFICANT_DIGITS + 1);
  const isTie = longer.digits.endsWith('5') && /^50*$/.test(scientific(x, 101).digits.slice(SIGNIFICANT_DIGITS));
  const evenBefore = Number(longer.digits[SIGNIFICANT_DIGITS - 1]) % 2 === 0;
  return isTie && evenBefore
    ? { digits: longer.digits.slice(0, SIGNIFICANT_DIGITS), exponent: longer.exponent }
    : scientific(x, SIGNIFICANT_DIGITS);
}

// The result of scanf: how many values it read, or -1 when the input had ended.
export const READ = 1;
export const NOT_READ = 0;
export const NO_INPUT = -1;

const isSpace = byte => byte === 32 || (byte >= 9 && byte <= 13);

export function skipSpaces(bytes, position) {
  while (position < bytes.length && isSpace(bytes[position])) position++;
  return position;
}

/**
 * scanf("%lf") on bytes from position. Like glibc it takes every character that could belong
 * to a number and only then looks at what it has, so "1ex" reads 1 and leaves "x".
 */
export function readNumber(bytes, position) {
  position = skipSpaces(bytes, position);
  if (position >= bytes.length) return { status: NO_INPUT, value: 0, position };

  const peek = () => (position < bytes.length ? String.fromCharCode(bytes[position]).toLowerCase() : '');
  const failed = () => ({ status: NOT_READ, value: 0, position });
  const takeWord = word => [...word].every(letter => peek() === letter && ++position);

  const sign = peek() === '-' ? -1 : 1;
  if (peek() === '-' || peek() === '+') position++;

  if (peek() === 'n') return takeWord('nan') ? { status: READ, value: NaN, position } : failed();
  if (peek() === 'i') {
    if (!takeWord('inf') || (peek() === 'i' && !takeWord('inity'))) return failed();
    return { status: READ, value: sign * Infinity, position };
  }

  let taken = '';
  const take = () => {
    taken += peek();
    position++;
  };
  if (peek() === '0') take();
  const isHex = taken === '0' && peek() === 'x';
  if (isHex) take();

  const digit = isHex ? /[0-9a-f]/ : /[0-9]/;
  const exponentLetter = isHex ? 'p' : 'e';
  let hasDigit = taken === '0';
  let hasPoint = false;
  let hasExponent = false;
  for (;;) {
    const next = peek();
    if ((hasExponent ? /[0-9]/ : digit).test(next)) {
      hasDigit = true;
    } else if (hasExponent && taken.endsWith(exponentLetter) && (next === '-' || next === '+')) {
      // the sign of the exponent
    } else if (hasDigit && !hasExponent && next === exponentLetter) {
      hasExponent = true;
    } else if (!hasPoint && !hasExponent && next === '.') {
      hasPoint = true;
    } else {
      break;
    }
    take();
  }

  const value = isHex ? parseHex(taken) : parseDecimal(taken);
  return value === null ? failed() : { status: READ, value: sign * value, position };
}

function parseDecimal(text) {
  const number = text.match(/^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/);
  return number && Number(number[0]);
}

// strtod on "0x" and what follows. Null when there is nothing after the prefix.
function parseHex(text) {
  if (text === '0x') return null;
  const [, whole, fraction = '', power = '0'] = text.match(/^0x([0-9a-f]*)\.?([0-9a-f]*)(?:p([-+]?\d+))?/);
  const digits = whole + fraction;
  if (digits === '') return 0; // only the 0 of "0x." is a number
  const limit = 1e6 + 4 * digits.length; // far beyond what a double holds, but still quick to shift by
  const exponent = Math.max(-limit, Math.min(limit, Number(power))) - 4 * fraction.length;
  return roundToDouble(BigInt(`0x${digits}`), exponent);
}

// The double nearest to mantissa * 2^exponent, ties to even.
function roundToDouble(mantissa, exponent) {
  const extra = Math.max(mantissa.toString(2).length - 53, -1074 - exponent);
  if (extra > 0) {
    const shift = BigInt(extra);
    const rest = BigInt.asUintN(extra, mantissa);
    const half = 1n << (shift - 1n);
    mantissa >>= shift;
    if (rest > half || (rest === half && mantissa % 2n === 1n)) mantissa++;
    exponent += extra;
  }
  return mantissa === 0n ? 0 : Number(mantissa) * 2 ** exponent;
}
