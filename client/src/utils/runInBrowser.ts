import type { RunResult } from './runCode';

export interface ToWorker {
  code: string;
  stdin: string;
}

export type FromWorker =
  | { type: 'ready' }
  | { type: 'output'; text: string }
  | { type: 'cut' }
  | { type: 'end'; error: string; seconds: number | null };

interface RunCallbacks {
  onOutput: (soFar: RunResult) => void; // a few times a second at most
  onEnd: (result: RunResult) => void; // exactly once, also when stopped
}

const TIME_LIMIT_MS = 60_000;
const LOAD_LIMIT_MS = 20_000;
const UPDATE_MS = 100;

const TIMED_OUT = 'Stopped after 60 seconds. Is there a loop that never ends?';
const NOT_LOADED = "Couldn't load the part that runs Z--. Check your connection, then try again or reload the page.";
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

  const start = (code: string, stdin: string, { onOutput, onEnd }: RunCallbacks) => {
    stopCurrent();
    const result: RunResult = { output: '', error: '', seconds: null, memoryKB: null };
    let worker: Worker | null = null;
    let hasEnded = false;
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
      onEnd({ ...result, ...outcome });
    };

    const update = () => {
      nextUpdate ??= setTimeout(() => {
        nextUpdate = undefined;
        onOutput({ ...result });
      }, UPDATE_MS);
    };

    const begin = (loaded: Worker) => {
      if (hasEnded) return;
      clearTimeout(timeLimit);
      timeLimit = setTimeout(() => end({ error: TIMED_OUT }), TIME_LIMIT_MS);
      worker = loaded;
      worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
        if (data.type === 'end') return end({ error: data.error, seconds: data.seconds }, true);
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

    const stop = () => end({ isStopped: true });
    stopCurrent = stop;
    return { stop };
  };

  const dispose = () => {
    isDisposed = true;
    stopCurrent();
    loading?.then(worker => worker.terminate(), () => {});
  };

  return { load, start, dispose };
}

export type BrowserRunner = ReturnType<typeof createBrowserRunner>;
