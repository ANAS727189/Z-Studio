import { useState } from 'react';
import type { MouseEvent } from 'react';

export interface Rename {
  file: string;
  value: string;
  place: 'tab' | 'explorer'; // each shows the file, but only one can have the focus
}

// The file name being edited, if any.
export function useFileRename(onRename: (from: string, to: string) => void) {
  const [rename, setRename] = useState<Rename | null>(null);

  const cancel = () => setRename(null);
  const finish = () => {
    if (rename) onRename(rename.file, rename.value);
    cancel();
  };

  // Ending a rename changes the width of its tab. If the mouse button going down did that, by taking the
  // focus, the other tabs would move and the click would miss. So the rename ends after the click instead.
  const finishAfterClick = {
    onMouseDown: (event: MouseEvent) => {
      if (rename && !(event.target instanceof HTMLInputElement)) event.preventDefault();
    },
    onClick: (event: MouseEvent) => {
      if (!(event.target instanceof HTMLInputElement)) finish();
    },
  };

  return { rename, setRename, cancel, finish, finishAfterClick };
}

export type FileRename = ReturnType<typeof useFileRename>;
