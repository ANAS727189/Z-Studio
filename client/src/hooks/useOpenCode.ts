import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { EXAMPLES, type Example } from '../examples';
import { decodeShare, SHARE_PREFIX, type SharedCode } from '../utils/share';
import { openCode, storedFileNames, type CodeToOpen, type Workspace } from '../utils/workspace';

export interface Notice {
  text: string;
  action?: { label: string; run: () => void };
}

interface Options {
  setWorkspace: Dispatch<SetStateAction<Workspace>>;
  input: string;
  setInput: (input: string) => void;
  onOpen: () => void;
}

// Opens examples and share links beside the user's own files. Nothing is run.
export function useOpenCode({ setWorkspace, input, setInput, onOpen }: Options) {
  const [notice, setNotice] = useState<Notice | null>(null);

  const open = (code: CodeToOpen) => {
    const taken = storedFileNames();
    setWorkspace(w => openCode(w, code, taken));
    setNotice(null);
    onOpen();
  };

  const openExample = ({ id, name, code, input: sample }: Example) => {
    open({ name: id, language: 'zmm', code });
    if (!sample || sample === input) return;
    if (!input.trim() || EXAMPLES.some(e => e.input === input)) return setInput(sample);
    setNotice({
      text: `${name} reads Standard Input. Yours was left as it is.`,
      action: { label: `Use ${sample}`, run: () => setInput(sample) },
    });
  };

  const openShared = ({ language, code, input: shared }: SharedCode) => {
    open({ name: 'shared', language, code });
    if (!shared || shared === input) return;
    setInput(shared);
    if (!input.trim()) return;
    setNotice({
      text: 'Standard Input now holds the input from the link.',
      action: { label: 'Put mine back', run: () => setInput(input) },
    });
  };

  // The listener below is added once, so it must look up the current function each time.
  const openSharedRef = useRef(openShared);
  useEffect(() => {
    openSharedRef.current = openShared;
  });

  useEffect(() => {
    let isGone = false;

    const openFromAddress = async () => {
      const { hash } = location;
      if (!hash.startsWith(SHARE_PREFIX)) return;
      const shared = await decodeShare(hash);
      if (isGone) return;
      // Without this, a refresh would open the link again.
      if (location.hash === hash) history.replaceState(history.state, '', location.pathname + location.search);
      if (shared) openSharedRef.current(shared);
      else setNotice({ text: 'This link could not be opened. It may be incomplete, or this browser may be too old.' });
    };

    openFromAddress();
    window.addEventListener('hashchange', openFromAddress);
    return () => {
      isGone = true;
      window.removeEventListener('hashchange', openFromAddress);
    };
  }, []);

  return { notice, setNotice, openExample };
}
