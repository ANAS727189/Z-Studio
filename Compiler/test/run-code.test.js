import axiosInstance from '../../client/src/utils/axiosInstance.ts';
import { runCode } from '../../client/src/utils/runCode.ts';

vi.mock('../../client/src/utils/axiosInstance.ts', () => ({ default: { post: vi.fn() } }));

const answer = data => axiosInstance.post.mockResolvedValue({ data });
const refuse = data => axiosInstance.post.mockRejectedValue({ isAxiosError: true, response: { data } });
const run = () => runCode('python', 'print(1)', '');

const accepted = {
  stdout: '1\n', stderr: null, compile_output: null, message: null, time: '0.01', memory: 9,
  status: { id: 3, description: 'Accepted' },
};

test('a program that ran', async () => {
  answer({ success: true, output: accepted });
  expect(await run()).toEqual({ output: '1\n', error: '', seconds: 0.01, memoryKB: 9 });
});

test('a program that failed keeps its output', async () => {
  answer({ success: true, output: { ...accepted, stderr: 'boom\n', status: { id: 11, description: 'Runtime Error' } } });
  expect(await run()).toMatchObject({ output: '1\n', error: 'boom' });
});

test.each([
  ['a web page', '<!doctype html><title>App</title>'],
  ['nothing', ''],
  ['null', null],
  ['JSON without a result', { success: true }],
  ['a result that is text', { success: true, output: '<html></html>' }],
  ['an empty result', { success: true, output: {} }],
])('an answer that is %s', async (_name, data) => {
  answer(data);
  expect(await run()).toEqual({
    output: '', error: 'The server sent an answer that is not a program result. Try again in a minute.', seconds: null, memoryKB: null,
  });
});

test('an error from the server is shown as it is', async () => {
  refuse({ success: false, error: 'Not set up.' });
  expect((await run()).error).toBe('Not set up.');
});

test.each([['a web page', '<html></html>'], ['another shape', { error: { code: '404' } }]])('an error that is %s', async (_name, data) => {
  refuse(data);
  expect((await run()).error).toMatch(/^Can't reach the server/);
});
