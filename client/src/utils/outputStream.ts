export const MAX_OUTPUT = 1_000_000;

// Writes sent one by one before slowing down, and how many more each millisecond allows.
const BURST = 5_000;
const PER_MS = 10;

interface Sink {
  onText: (text: string) => void;
  onCut: () => void; // the limit was passed, and the rest is dropped
  now?: () => number;
}

// Passes on what a running program prints. The program blocks its thread, so no timer can send
// leftovers later: each write is sent at once until there are too many for the page to keep up
// with, and after that they are joined together.
export function createOutputStream({ onText, onCut, now = () => performance.now() }: Sink) {
  let room = MAX_OUTPUT;
  let isCut = false;
  let pending = '';
  let sends = BURST;
  let lastRefill = now();

  const flush = () => {
    if (pending) onText(pending);
    pending = '';
  };

  const write = (text: string) => {
    if (isCut) return;
    if (text.length > room) {
      const splitsPair = /[\uD800-\uDBFF]/.test(text.charAt(room - 1));
      pending += text.slice(0, splitsPair ? room - 1 : room);
      flush();
      isCut = true;
      onCut();
      return;
    }
    room -= text.length;
    pending += text;

    if (sends === 0) {
      const time = now();
      sends = Math.min(BURST, Math.floor((time - lastRefill) * PER_MS));
      if (sends === 0) return;
      lastRefill = time;
    }
    sends--;
    flush();
  };

  return { write, flush };
}

export type OutputStream = ReturnType<typeof createOutputStream>;
