import { createBrowserRunner } from '../../client/src/utils/runInBrowser.ts';

class FakeWorker {
  isAlive = true;
  received = [];
  postMessage(message) { this.received.push(message); }
  terminate() { this.isAlive = false; }
  say(data) { this.onmessage?.({ data }); }
  fail() { this.onerror?.({ preventDefault() {} }); }
}

function setup({ autoReady = true } = {}) {
  const workers = [];
  const runner = createBrowserRunner(async () => {
    const worker = new FakeWorker();
    workers.push(worker);
    if (autoReady) queueMicrotask(() => queueMicrotask(() => queueMicrotask(() => worker.say({ type: 'ready' }))));
    return worker;
  });
  const start = async (code = 'code', canType = true) => {
    const outputs = [];
    const ends = [];
    const { stop, sendInput } = runner.start(code, 'in', { canType, onOutput: r => outputs.push(r), onEnd: r => ends.push(r) });
    await vi.advanceTimersByTimeAsync(0);
    return { stop, sendInput, outputs, ends };
  };
  return { runner, workers, start };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('running in the browser', () => {
  test('passes on output a few times a second, and then the result', async () => {
    const { workers, start } = setup();
    const { outputs, ends } = await start();
    expect(workers[0].received).toEqual([{ code: 'code', stdin: 'in' }]);

    for (const text of ['a\n', 'b\n', 'c\n']) workers[0].say({ type: 'output', text });
    expect(outputs).toHaveLength(0);
    vi.advanceTimersByTime(100);
    expect(outputs.map(r => r.output)).toEqual(['a\nb\nc\n']);

    workers[0].say({ type: 'output', text: 'd\n' });
    workers[0].say({ type: 'end', error: 'Runtime error at line 2: x', seconds: 0.5 });
    expect(ends).toEqual([{ output: 'a\nb\nc\nd\n', error: 'Runtime error at line 2: x', seconds: 0.5, memoryKB: null }]);
    vi.advanceTimersByTime(120_000);
    expect(outputs).toHaveLength(1);
    expect(ends).toHaveLength(1);
  });

  test('the worker is loaded early and used again', async () => {
    const { runner, workers, start } = setup();
    await runner.load();
    await start();
    workers[0].say({ type: 'end', error: '', seconds: 0 });
    const second = await start('two');
    expect(workers).toHaveLength(1);
    expect(workers[0].received).toHaveLength(2);
    workers[0].say({ type: 'end', error: '', seconds: 0 });
    expect(second.ends).toHaveLength(1);
  });

  test('stop ends the worker at once and keeps the output so far', async () => {
    const { workers, start } = setup();
    const { stop, outputs, ends } = await start();
    workers[0].say({ type: 'output', text: 'a\n' });
    stop();
    expect(workers[0].isAlive).toBe(false);
    expect(ends).toMatchObject([{ output: 'a\n', error: '', isStopped: true }]);

    workers[0].say({ type: 'output', text: 'late\n' });
    workers[0].say({ type: 'end', error: '', seconds: 1 });
    vi.advanceTimersByTime(120_000);
    stop();
    expect(ends).toHaveLength(1);
    expect(outputs).toHaveLength(0);
  });

  test('after a stop the next run gets a new worker', async () => {
    const { workers, start } = setup();
    (await start()).stop();
    const { ends } = await start('two');
    expect(workers).toHaveLength(2);
    expect(workers[1].received).toEqual([{ code: 'two', stdin: 'in' }]);
    workers[1].say({ type: 'end', error: '', seconds: 0 });
    expect(ends).toHaveLength(1);
  });

  test('starting another run stops the first', async () => {
    const { workers, start } = setup();
    const first = await start();
    const second = await start('two');
    expect(first.ends).toMatchObject([{ isStopped: true }]);
    workers[1].say({ type: 'output', text: 'two\n' });
    vi.advanceTimersByTime(100);
    expect(second.outputs).toMatchObject([{ output: 'two\n' }]);
    expect(first.outputs).toHaveLength(0);
  });

  test('stops by itself after 60 seconds', async () => {
    const { workers, start } = setup();
    const { ends } = await start();
    vi.advanceTimersByTime(59_999);
    expect(ends).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(ends).toMatchObject([{ error: 'Stopped after 60 seconds. Is there a loop that never ends?' }]);
    expect(workers[0].isAlive).toBe(false);
  });

  test('says so when output was cut', async () => {
    const { workers, start } = setup();
    const { outputs, ends } = await start();
    workers[0].say({ type: 'cut' });
    vi.advanceTimersByTime(100);
    workers[0].say({ type: 'end', error: '', seconds: 1 });
    expect(outputs).toMatchObject([{ isCut: true }]);
    expect(ends).toMatchObject([{ isCut: true }]);
  });

  test('a crash ends the run, and the next one works', async () => {
    const { workers, start } = setup();
    const { ends } = await start();
    workers[0].say({ type: 'output', text: 'a\n' });
    workers[0].fail();
    expect(ends).toMatchObject([{ output: 'a\n', error: expect.stringContaining('crashed') }]);
    expect(workers[0].isAlive).toBe(false);
    await start();
    expect(workers[1].received).toHaveLength(1);
  });

  test('a worker that cannot load is reported, and tried again next time', async () => {
    let fails = true;
    const workers = [];
    const runner = createBrowserRunner(async () => {
      const worker = new FakeWorker();
      workers.push(worker);
      setTimeout(() => (fails ? worker.fail() : worker.say({ type: 'ready' })), 1);
      return worker;
    });
    const ends = [];
    const callbacks = { onOutput() {}, onEnd: r => ends.push(r) };
    runner.start('', '', callbacks);
    await vi.advanceTimersByTimeAsync(1);
    expect(ends).toMatchObject([{ error: expect.stringContaining("Couldn't load") }]);
    expect(workers[0].isAlive).toBe(false);

    fails = false;
    runner.start('', '', callbacks);
    await vi.advanceTimersByTimeAsync(1);
    expect(workers[1].received).toHaveLength(1);
  });

  test('never hangs when the worker does not answer', async () => {
    const { start } = setup({ autoReady: false });
    const { ends } = await start();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(ends).toMatchObject([{ error: expect.stringContaining("Couldn't load") }]);
  });

  test('can be stopped while the worker is still loading', async () => {
    const { workers, start } = setup({ autoReady: false });
    const first = await start();
    first.stop();
    expect(first.ends).toMatchObject([{ isStopped: true }]);
    const second = await start('two');
    workers[0].say({ type: 'ready' });
    await vi.advanceTimersByTimeAsync(0);
    expect(workers).toHaveLength(1);
    expect(workers[0].received).toEqual([{ code: 'two', stdin: 'in' }]);
    expect(second.ends).toHaveLength(0);
  });

  test.each(['idle', 'running', 'loading'])('leaves no worker behind when it is %s', async state => {
    const { runner, workers, start } = setup({ autoReady: state !== 'loading' });
    if (state === 'running') await start();
    else runner.load();
    await vi.advanceTimersByTimeAsync(0);
    runner.dispose();
    if (state === 'loading') workers[0].say({ type: 'ready' });
    await vi.advanceTimersByTimeAsync(0);
    expect(workers.map(w => w.isAlive)).toEqual([false]);
  });
});

describe('input while a program runs', () => {
  const NO_INPUT = 'Runtime error at line 2: input(x) has no input left to read';
  async function waiting() {
    const all = setup();
    const run = await all.start();
    const [worker] = all.workers;
    worker.say({ type: 'output', text: 'x?\n' });
    worker.say({ type: 'input', error: NO_INPUT, seconds: 0.25 });
    return { ...all, ...run, worker };
  }

  test('says at once that it is needed, and echoes what is sent', async () => {
    const { worker, outputs, ends, sendInput } = await waiting();
    expect(outputs).toMatchObject([{ output: 'x?\n', error: '', seconds: null, typing: 'needed' }]);
    sendInput('5 6');
    expect(outputs.at(-1)).toMatchObject({ output: 'x?\n5 6\n', typing: 'sent' });
    expect(worker.received.at(-1)).toEqual({ line: '5 6' });
    worker.say({ type: 'output', text: 'got 5\n' });
    worker.say({ type: 'end', error: '', seconds: 0.5 });
    expect(ends).toEqual([{ output: 'x?\n5 6\ngot 5\n', error: '', seconds: 0.5, memoryKB: null, typed: [{ start: 3, end: 7 }] }]);
    expect(worker.isAlive).toBe(true);
  });

  test('is the usual error where nothing can be typed', async () => {
    const { workers, start } = setup();
    const { outputs, ends } = await start('code', false);
    workers[0].say({ type: 'input', error: NO_INPUT, seconds: 0.25 });
    expect(ends).toEqual([{ output: '', error: NO_INPUT, seconds: 0.25, memoryKB: null }]);
    expect(outputs).toHaveLength(0);
  });

  test('only one line is sent each time it is needed', async () => {
    const { worker, sendInput } = await waiting();
    sendInput('');
    sendInput('too early');
    expect(worker.received.slice(1)).toEqual([{ line: '' }]);
    worker.say({ type: 'input', error: NO_INPUT, seconds: 0 });
    sendInput('b');
    expect(worker.received.slice(1)).toEqual([{ line: '' }, { line: 'b' }]);
  });

  test('ending the input gives the usual error', async () => {
    const { worker, ends, sendInput } = await waiting();
    sendInput('', true);
    expect(ends).toEqual([{ output: 'x?\n', error: NO_INPUT, seconds: 0.25, memoryKB: null }]);
    expect(worker.received).toHaveLength(1);
    expect(worker.isAlive).toBe(true);
  });

  test('text in the field is still sent when the input ends', async () => {
    const { worker, outputs, ends, sendInput } = await waiting();
    sendInput('7', true);
    expect(worker.received.at(-1)).toEqual({ line: '7' });
    expect(outputs.at(-1).typing).toBeUndefined();
    expect(ends).toHaveLength(0);
    worker.say({ type: 'input', error: NO_INPUT, seconds: 1 });
    expect(ends).toMatchObject([{ output: 'x?\n7\n', error: NO_INPUT, seconds: 1 }]);
  });

  test('waiting does not count towards the time limit', async () => {
    const { worker, ends, sendInput } = await waiting();
    vi.advanceTimersByTime(3_600_000);
    expect(ends).toHaveLength(0);
    sendInput('1');
    vi.advanceTimersByTime(59_999);
    expect(ends).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(ends).toMatchObject([{ error: expect.stringContaining('Stopped after 60 seconds') }]);
    expect(worker.isAlive).toBe(false);
  });

  test('stop works while it waits, and keeps the worker', async () => {
    const { runner, worker, workers, ends, stop, sendInput } = await waiting();
    stop();
    sendInput('late');
    expect(ends).toMatchObject([{ output: 'x?\n', error: '', isStopped: true }]);
    expect(worker.received).toHaveLength(1);
    runner.start('two', '', { onOutput() {}, onEnd() {} });
    await vi.advanceTimersByTimeAsync(0);
    expect(workers).toHaveLength(1);
    expect(worker.received.at(-1)).toEqual({ code: 'two', stdin: '' });
  });

  test('stop after a line was sent ends the worker', async () => {
    const { worker, ends, stop, sendInput } = await waiting();
    sendInput('1');
    stop();
    expect(worker.isAlive).toBe(false);
    expect(ends).toMatchObject([{ isStopped: true }]);
  });

  test('the echo starts on its own line after output that was cut', async () => {
    const { worker, start } = await waiting();
    const { outputs, sendInput } = await start();
    worker.say({ type: 'output', text: 'cut he' });
    worker.say({ type: 'cut' });
    worker.say({ type: 'input', error: NO_INPUT, seconds: 0 });
    sendInput('1');
    expect(outputs.at(-1).output).toBe('cut he\n1\n');
  });
});
