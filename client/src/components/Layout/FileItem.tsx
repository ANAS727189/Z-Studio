import type { MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { X } from 'lucide-react';
import type { FileRename, Rename } from '../../hooks/useFileRename';

interface FileItemProps {
  file: string;
  place: Rename['place'];
  isActive: boolean;
  isUnsaved?: boolean;
  renaming: FileRename;
  className: string;
  nameClassName: string;
  onSelect: () => void;
  onClose: () => void;
}

// A file in the tab bar or the explorer: its name, which can be edited in place, and a close button.
const FileItem = ({ file, place, isActive, isUnsaved, renaming, className, nameClassName, onSelect, onClose }: FileItemProps) => {
  const { rename, setRename, cancel, finish } = renaming;
  const startRename = () => setRename({ file, value: file, place });

  const close = (event: MouseEvent) => {
    event.stopPropagation();
    if (rename?.file === file) cancel();
    else finish();
    onClose();
  };

  return (
    <div
      data-active={isActive || undefined}
      onClick={onSelect}
      className={`flex h-8 items-center gap-1 rounded-full pl-3 pr-1.5 text-sm cursor-pointer transition-colors ${isActive ? 'bg-line text-snow' : 'text-soft hover:text-snow'} ${className}`}
    >
      {rename?.file === file && rename.place === place ? (
        <input
          type="text"
          aria-label="File name"
          value={rename.value}
          onChange={event => setRename({ ...rename, value: event.target.value })}
          onKeyDown={event => {
            if (event.key !== 'Enter' && event.key !== 'Escape') return;
            const item = event.currentTarget.parentElement!;
            flushSync(event.key === 'Enter' ? finish : cancel);
            item.querySelector('button')?.focus();
          }}
          onBlur={finish}
          onClick={event => event.stopPropagation()}
          autoFocus
          className={`min-w-0 rounded-sm bg-deep px-1 text-snow outline-2 outline-azure ${nameClassName}`}
        />
      ) : (
        <button
          type="button"
          aria-current={isActive || undefined}
          title="Double-click or press F2 to rename"
          onDoubleClick={startRename}
          onKeyDown={event => event.key === 'F2' && startRename()}
          className={`truncate text-left cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-azure ${nameClassName}`}
        >
          {file}
        </button>
      )}
      {isUnsaved && <div role="img" aria-label="Not saved" className="ml-1 size-2 shrink-0 rounded-full bg-amber" />}
      <button
        type="button"
        aria-label={`Close ${file}`}
        onClick={close}
        className="shrink-0 cursor-pointer rounded-full p-1 text-soft hover:text-coral focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-azure"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
};

export default FileItem;
