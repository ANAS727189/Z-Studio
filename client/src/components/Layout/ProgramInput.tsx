import { ChevronRight, CornerDownLeft } from 'lucide-react';
import { useLayoutEffect, useRef, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';

interface ProgramInputProps {
  isNeeded: boolean; // false while the program is busy with the last line
  onSend: (text: string, isLast?: boolean) => void;
}

// Where someone is typing, or moving between tabs with the arrow keys.
const KEEPS_FOCUS = 'input, textarea, .monaco-editor, [role=tab]';

// The line at the end of the output where a running program gets its input, like in a terminal.
const ProgramInput = ({ isNeeded, onSend }: ProgramInputProps) => {
  const field = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    const input = field.current!;
    if (!isNeeded) return;
    if (document.activeElement !== input && document.activeElement?.closest(KEEPS_FOCUS)) return;
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: 'nearest' });
  }, [isNeeded]);

  // When the program ends, the focus goes to the output instead of getting lost.
  useLayoutEffect(() => {
    const input = field.current!;
    return () => {
      if (document.activeElement === input) input.closest<HTMLElement>('[tabindex="-1"]')?.focus({ preventScroll: true });
    };
  }, []);

  const send = (isLast = false) => {
    if (!isNeeded) return; // what is typed ahead stays in the field
    const text = field.current!.value;
    field.current!.value = '';
    onSend(text, isLast);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    send();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!event.ctrlKey || event.key.toLowerCase() !== 'd') return;
    event.preventDefault();
    send(true);
  };

  // The browser would join pasted lines into one. All but the last are sent, like in a terminal.
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\r\n?/g, '\n');
    if (!pasted.includes('\n')) return;
    event.preventDefault();
    if (!isNeeded) return;
    const { value, selectionStart, selectionEnd } = event.currentTarget;
    const text = value.slice(0, selectionStart!) + pasted + value.slice(selectionEnd!);
    const end = text.lastIndexOf('\n');
    event.currentTarget.value = text.slice(end + 1);
    onSend(text.slice(0, end));
  };

  return (
    <form onSubmit={onSubmit} className={`-mx-4 mt-1 border-l-2 bg-raised/70 px-3.5 py-2 ${isNeeded ? 'border-amber' : 'border-line'}`}>
      <div className="flex items-center gap-2 text-amber">
        <ChevronRight aria-hidden="true" className={`size-4 shrink-0 ${isNeeded ? 'motion-safe:animate-pulse' : 'opacity-40'}`} />
        <input
          ref={field}
          type="text"
          aria-label="Program input"
          placeholder={isNeeded ? 'Type your answer' : ''}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          enterKeyHint="send"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="min-w-0 flex-1 scroll-mb-24 bg-transparent py-0.5 text-base caret-amber outline-none placeholder:text-dim sm:text-sm"
        />
        <button
          type="submit"
          disabled={!isNeeded}
          className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-amber px-3 py-1 font-sans text-xs font-bold text-ink hover:bg-snow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azure disabled:cursor-default disabled:bg-line disabled:text-soft"
        >
          Send <CornerDownLeft aria-hidden="true" className="size-3" />
        </button>
      </div>
      <div className="mt-1 pl-6 font-sans text-xs text-soft">
        <button
          type="button"
          onClick={() => send(true)}
          disabled={!isNeeded}
          title="Tell the program there is no more input (Ctrl+D)"
          className="cursor-pointer rounded-sm underline decoration-dim underline-offset-2 hover:text-snow focus-visible:outline-2 focus-visible:outline-azure disabled:cursor-default disabled:opacity-60"
        >
          End input
        </button>
        <span className="max-sm:hidden"> or press Ctrl+D when there is nothing more to type</span>
      </div>
    </form>
  );
};

export default ProgramInput;
