import { useState, type KeyboardEvent } from 'react';
import { BookOpen } from 'lucide-react';
import { Button } from '../ui/button';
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
      <Button onClick={() => setIsOpen(true)} aria-label="Examples" aria-haspopup="dialog" className="px-2.5">
        <BookOpen />
        <span className="hidden sm:inline">Examples</span>
      </Button>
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
                  className="grid w-full cursor-pointer gap-x-4 rounded-xl px-3 py-2 text-left transition-colors hover:bg-line focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-azure sm:grid-cols-[11rem_1fr] sm:items-baseline"
                >
                  <span className="text-sm font-semibold">{example.name}</span>
                  <span className="text-sm text-soft">{example.about}</span>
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
