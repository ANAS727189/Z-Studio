import type { CodeLocation } from '../../hooks/useProblems';

// "Error at line 3, column 7: ..." and "Runtime error at line 4: ...", as the compiler and its programs write them.
const LOCATION = /^((?:Runtime error|Error) at )(line \d+(?:, column \d+)?)/m;

interface ErrorTextProps {
  text: string;
  onGoTo?: (location: CodeLocation) => void; // left out when there is no code to go to
}

const ErrorText = ({ text, onGoTo }: ErrorTextProps) => {
  if (!onGoTo) return <>{text}</>;

  // Splitting on two groups gives: text, prefix, location, text, prefix, location, ..., text.
  return text.split(LOCATION).map((part, i) => {
    if (i % 3 !== 2) return part;
    const [line, column] = part.match(/\d+/g)!.map(Number);
    return (
      <button
        key={i}
        type="button"
        onClick={() => onGoTo({ line, column })}
        className="cursor-pointer rounded-sm text-purple-300 underline underline-offset-2 hover:text-purple-200 focus-visible:outline-2 focus-visible:outline-purple-400"
      >
        {part}
      </button>
    );
  });
};

export default ErrorText;
