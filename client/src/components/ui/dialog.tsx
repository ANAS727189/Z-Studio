import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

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
      className="m-auto w-[calc(100%-1.5rem)] max-w-xl max-h-[85dvh] overflow-hidden rounded-xl border border-[#2a2a34] bg-[#0f0f17] text-gray-200 shadow-2xl backdrop:bg-black/60"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-[#1a1a24] px-4 py-3">
          <div>
            <h2 id={`${id}-title`} className="text-base font-semibold text-white">{title}</h2>
            <p id={`${id}-description`} className="mt-0.5 text-xs text-gray-400">{description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cursor-pointer rounded-lg p-2 text-gray-400 transition-colors hover:bg-[#1a1a24] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
