import { compile } from '../src/compile.js';
import { wrap } from './helpers.js';

const messages = body => compile(wrap(body)).diagnostics.map(d => `${d.line}: ${d.message}`);
const F = 'fun f {\narg = (x)\nreturn x\n}\n';

test.each([
  ['an empty array blames the line that changes it', 'let a = []\na = [1]', ["3: a has 0 elements, so it can't be set to an array of 1"]],
  ['one element is not "1 elements"', 'let a = [1]\na = [1, 2]', ["3: a has 1 element, so it can't be set to an array of 2"]],
  ['a function without its brackets', `${F}print(f)`, ['6: f is a function. To call it, write f(...)']],
  ['a function set to a value', `${F}let y = f`, ['6: f is a function. To call it, write f(...)']],
  ['an array passed to a function', `${F}let a = [1]\nprint(f(a))`, ["7: a is an array, and arrays can't be passed to a function"]],
  ['an array written in a call', `${F}print(f([1]))`, ["6: Arrays can't be passed to a function"]],
  ['a function that returns an empty array', 'fun g {\nreturn []\n}\nlet a = g()', ['3: An array can only be created by assigning it to a variable']],
  ['a variable with the name of a function', `${F}let f = 2\nprint(f)`, []],
])('%s', (_name, body, expected) => expect(messages(body)).toEqual(expected));
