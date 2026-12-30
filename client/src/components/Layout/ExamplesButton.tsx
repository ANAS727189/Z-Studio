import { useState, type KeyboardEvent } from 'react';
import { BookOpen } from 'lucide-react';
import { Dialog } from '../ui/dialog';
import { EXAMPLES, type Example } from '../../examples';

function moveFocus(e: KeyboardEvent<HTMLUListElement>) {
  const buttons = [...e.currentTarget.querySelectorAll('button')];
  const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
  const target = {
    ArrowDown: Math.min(current + 1, buttons.length - 1),
    ArrowUp: Math.max(current - 1, 0),
    Home: 0,
    End: buttons.length - 1,
  }[e.key];
  if (target === undefined) return;
  e.preventDefault();
  buttons[target].focus();
}

const ExamplesButton = ({ onOpen }: { onOpen: (example: Example) => void }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Examples"
        aria-haspopup="dialog"
        className="flex cursor-pointer items-center gap-2 rounded-lg p-2 text-sm text-gray-300 transition-colors hover:bg-[#1a1a24] hover:text-white"
      >
        <BookOpen className="h-4 w-4" />
        <span className="hidden sm:inline">Examples</span>
      </button>
      {isOpen && (
        <Dialog
          title="Examples"
          description="Each one opens in a new tab. Your files stay as they are."
          onClose={() => setIsOpen(false)}
        >
          <ul onKeyDown={moveFocus} className="overflow-y-auto overscroll-contain p-2">
            {EXAMPLES.map((example, i) => (
              <li key={example.id}>
                <button
                  type="button"
                  data-autofocus={i === 0 || undefined}
                  onClick={() => {
                    setIsOpen(false);
                    onOpen(example);
                  }}
                  className="grid w-full cursor-pointer gap-x-4 rounded-lg px-3 py-2 text-left outline-none transition-colors hover:bg-[#1a1a24] focus-visible:bg-[#1a1a24] focus-visible:ring-1 focus-visible:ring-purple-500 sm:grid-cols-[11rem_1fr] sm:items-baseline"
                >
                  <span className="text-sm font-medium text-gray-100">{example.name}</span>
                  <span className="text-xs text-gray-400">{example.about}</span>
                </button>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </>
  );
};

export default ExamplesButton;
