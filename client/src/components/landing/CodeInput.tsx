import { highlight } from '../code/highlight';

interface CodeInputProps {
  value: string;
  onChange: (value: string) => void;
  onRun: () => void;
}

// A text field over a coloured copy of its text. Far lighter than Monaco, and easier on phones.
const CodeInput = ({ value, onChange, onRun }: CodeInputProps) => (
  <div className="code-input">
    <div className="code-input-size">
      <pre aria-hidden="true">{highlight(value)}{'\n'}</pre>
      <textarea
        aria-label="Z-- program"
        value={value}
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
          event.preventDefault();
          onRun();
        }}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        wrap="off"
      />
    </div>
  </div>
);

export default CodeInput;
