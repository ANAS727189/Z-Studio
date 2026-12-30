import type { RunResult } from './runCode';

// Starts a program, or continues the one that is waiting with a line of input.
export type ToWorker = { code: string; stdin: string } | { line: string };

export type FromWorker =
  | { type: 'ready' }
  | { type: 'output'; text: string }
  | { type: 'cut' }
  | { type: 'input'; error: string; seconds: number | null } // it needs a line. The rest is for when there is none
  | { type: 'end'; error: string; seconds: number | null };

export interface TextRange {
  start: number;
  end: number;
}

export interface BrowserResult extends RunResult {
  // Set once the program has asked for input that was not in the box, while it runs.
  typing?: 'needed' | 'sent';
  typed?: TextRange[]; // the parts of output that the user wrote
}

interface RunOptions {
  canType?: boolean; // there is a place to type input. Otherwise running out of it is an error
  onOutput: (soFar: BrowserResult) => void; // a few times a second at most, and when it waits for input
  onEnd: (result: BrowserResult) => void; // exactly once, also when stopped
}

const TIME_LIMIT_MS = 60_000;
const LOAD_LIMIT_MS = 20_000;
const UPDATE_MS = 100;

const TIMED_OUT = 'Stopped after 60 seconds. Is there a loop that never ends?';
const NOT_LOADED = "Couldn't load the part that runs Z--. Check your connection, then reload the page.";
const CRASHED = 'The program crashed. It may have used too much memory.';

// Inline, so that a new worker needs no network. Otherwise Run would fail offline after a Stop.
async function createWorker(): Promise<Worker> {
  const { default: ZmmWorker } = await import('../workers/zmm.worker?worker&inline');
  return new ZmmWorker();
}

async function loadWorker(create: () => Promise<Worker>): Promise<Worker> {
  const worker = await create();
  try {
    await new Promise((resolve, reject) => {
      worker.onmessage = resolve; // its first message says it is ready
      worker.onerror = reject;
    });
    return worker;
  } catch (error) {
    worker.terminate();
    throw error;
  }
}

// Runs Z-- programs in a worker, one at a time. The worker is loaded ahead of time and used again
// until a program has to be stopped, which only ending the worker can do.
export function createBrowserRunner(create = createWorker) {
  let loading: Promise<Worker> | null = null;
  let isDisposed = false;
  let stopCurrent = () => {};

  const load = () => {
    if (!loading) {
      loading = loadWorker(create);
      loading.catch(() => { loading = null; }); // the next run tries again
    }
    return loading;
  };

  const start = (code: string, stdin: string, { canType = false, onOutput, onEnd }: RunOptions) => {
    stopCurrent();
    const result: BrowserResult = { output: '', error: '', seconds: null, memoryKB: null };
    let worker: Worker | null = null;
    let hasEnded = false;
    let isInputOver = !canType;
    let withoutInput: Partial<RunResult> = {}; // how it ends if there is no more input
    let timeLimit = setTimeout(() => end({ error: NOT_LOADED }), LOAD_LIMIT_MS);
    let nextUpdate: ReturnType<typeof setTimeout> | undefined;

    const end = (outcome: Partial<RunResult>, isWorkerUsable = false) => {
      if (hasEnded) return;
      hasEnded = true;
      clearTimeout(timeLimit);
      clearTimeout(nextUpdate);
      if (worker) {
        // Messages can still arrive after terminate().
        worker.onmessage = null;
        worker.onerror = null;
        if (!isWorkerUsable) {
          worker.terminate();
          loading = null;
          if (!isDisposed) load();
        }
      }
      onEnd({ ...result, ...outcome, typing: undefined });
    };

    const updateNow = () => {
      clearTimeout(nextUpdate);
      nextUpdate = undefined;
      onOutput({ ...result });
    };

    const update = () => {
      nextUpdate ??= setTimeout(updateNow, UPDATE_MS);
    };

    const limitTime = () => {
      timeLimit = setTimeout(() => end({ error: TIMED_OUT }), TIME_LIMIT_MS);
    };

    const begin = (loaded: Worker) => {
      if (hasEnded) return;
      clearTimeout(timeLimit);
      limitTime();
      worker = loaded;
      worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
        if (data.type === 'end') return end({ error: data.error, seconds: data.seconds }, true);
        if (data.type === 'input') {
          clearTimeout(timeLimit);
          withoutInput = { error: data.error, seconds: data.seconds };
          if (isInputOver) return end(withoutInput, true);
          result.typing = 'needed';
          return updateNow();
        }
        if (data.type === 'output') result.output += data.text;
        if (data.type === 'cut') result.isCut = true;
        update();
      };
      worker.onerror = event => {
        event.preventDefault();
        end({ error: CRASHED });
      };
      worker.postMessage({ code, stdin } satisfies ToWorker);
    };

    load().then(begin, () => end({ error: NOT_LOADED }));

    // Sends what was typed. isLast says that nothing will follow it.
    const sendInput = (text: string, isLast = false) => {
      if (hasEnded || result.typing !== 'needed') return;
      isInputOver = isLast;
      if (isLast && text === '') return end(withoutInput, true);
      if (result.output && !result.output.endsWith('\n')) result.output += '\n'; // it was cut
      const start = result.output.length;
      result.output += `${text}\n`; // as a terminal does
      result.typed = [...(result.typed ?? []), { start, end: result.output.length }];
      result.typing = isLast ? undefined : 'sent';
      limitTime();
      worker!.postMessage({ line: text } satisfies ToWorker);
      updateNow();
    };

    // While it waits for input nothing is running, so the worker can stay.
    const stop = () => end({ isStopped: true }, result.typing === 'needed');
    stopCurrent = stop;
    return { stop, sendInput };
  };

  const dispose = () => {
    isDisposed = true;
    stopCurrent();
    loading?.then(worker => worker.terminate(), () => {});
  };

  return { load, start, dispose };
}

export type BrowserRunner = ReturnType<typeof createBrowserRunner>;
