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
    <form onSubmit={onSubmit} className="flex items-center gap-2">
      <input
        ref={field}
        type="text"
        aria-label="Program input"
        placeholder={isNeeded ? 'Type here, press Enter' : ''}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        enterKeyHint="send"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className="flex-1 min-w-0 scroll-mb-16 bg-transparent border-b border-amber-300/60 text-base sm:text-sm text-gray-100 placeholder-gray-400 outline-none focus:border-amber-300"
      />
      <button
        type="button"
        onClick={() => send(true)}
        disabled={!isNeeded}
        title="Tell the program there is no more input (Ctrl+D)"
        className="shrink-0 cursor-pointer rounded border border-[#3a3a4a] px-2 py-1 font-sans text-xs text-gray-300 hover:bg-[#2a2a34] hover:text-gray-100 focus-visible:outline-2 focus-visible:outline-purple-400 disabled:cursor-default disabled:opacity-50"
      >
        End input
      </button>
    </form>
  );
};

export default ProgramInput;
