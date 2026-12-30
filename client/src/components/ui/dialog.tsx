import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './button';

interface DialogProps {
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}

// Rendered only while open. The native element keeps focus inside, closes on Escape
// and gives focus back to the button that opened it.
export function Dialog({ title, description, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      onClose={() => !ref.current?.open && onClose()}
      onClick={e => e.target === ref.current && onClose()}
      className="m-auto w-[calc(100%-1.5rem)] max-w-xl max-h-[85dvh] overflow-hidden rounded-2xl border border-line bg-raised text-snow shadow-xl shadow-ink/40 backdrop:bg-ink/70"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-line py-3 pl-5 pr-3">
          <div>
            <h2 id={`${id}-title`} className="text-lg font-bold">{title}</h2>
            <p id={`${id}-description`} className="text-sm text-soft">{description}</p>
          </div>
          <Button size="icon" onClick={onClose} aria-label="Close"><X /></Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
