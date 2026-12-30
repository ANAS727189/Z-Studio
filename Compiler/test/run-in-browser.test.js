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
  const start = async (code = 'code') => {
    const outputs = [];
    const ends = [];
    const { stop } = runner.start(code, 'in', { onOutput: r => outputs.push(r), onEnd: r => ends.push(r) });
    await vi.advanceTimersByTimeAsync(0);
    return { stop, outputs, ends };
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
