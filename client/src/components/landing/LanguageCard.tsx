import { highlight } from '../code/highlight';

const RULES = [
  ['let name = "Z"', 'Text, numbers, booleans and arrays. No types to write.'],
  ['name += "--"', 'Joins text, or adds numbers.'],
  ['let list = [3, 1, 2]', 'Arrays have a fixed length. list[0] is the first element.'],
  ['if x > 0 { } else { }', 'Conditions need no parentheses.'],
  ['for i = 0, i < 10, i++ { }', 'Start, condition, step. while, break and continue work too.'],
  ['fun add { arg = (a, b) return a + b }', 'Parameters go in arg. Functions can call themselves.'],
  ['let mask = 6 ^ 3 | 8', 'Bitwise math, on whole numbers.'],
  ['input(age)', 'Reads a number, or a line if age holds text.'],
  ['print("Hi " + name)', 'Prints one line.'],
];

const LanguageCard = () => (
  <dl className="card">
    {RULES.map(([code, meaning]) => (
      <div key={code}>
        <dt><code>{highlight(code)}</code></dt>
        <dd>{meaning}</dd>
      </div>
    ))}
  </dl>
);

export default LanguageCard;
