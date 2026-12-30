import { isAxiosError } from 'axios';
import axiosInstance from './axiosInstance';
import { LANGUAGES, type LanguageKey } from '../lib/languages';

export interface RunResult {
  output: string;
  error: string;
  seconds: number | null;
  memoryKB: number | null;
  isCut?: boolean; // it printed more than we keep
  isStopped?: boolean; // by the user
}

interface Judge0Output {
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  message: string | null;
  time: string | null;
  memory: number | null;
  status: { id: number; description: string };
}

const JUDGE0_ACCEPTED = 3;

export type ServerLanguage = Exclude<LanguageKey, 'zmm'>;

const failed = (error: string): RunResult => ({ output: '', error, seconds: null, memoryKB: null });

// Runs a program on Judge0, through our server. Z-- runs in the browser instead: see runInBrowser.ts.
export async function runCode(language: ServerLanguage, code: string, stdin: string): Promise<RunResult> {
  try {
    return await runJudge0(language, code, stdin);
  } catch (err) {
    if (isAxiosError(err)) {
      const data = err.response?.data;
      if (typeof data?.error === 'string') return failed(data.error);
      return failed("Can't reach the server. It may be waking up, so try again in a minute.");
    }
    return failed(err instanceof Error ? err.message : String(err));
  }
}

async function runJudge0(language: ServerLanguage, code: string, stdin: string): Promise<RunResult> {
  const { data } = await axiosInstance.post('/judge0/compile', {
    language_id: LANGUAGES[language].judge0Id,
    source_code: code,
    stdin,
  });
  const result: Judge0Output | undefined = data?.output;
  if (typeof result?.status?.id !== 'number') {
    return failed('The server sent an answer that is not a program result. Try again in a minute.');
  }

  // Judge0 answers 200 even when the program does not compile or crashes.
  const succeeded = result.status.id === JUDGE0_ACCEPTED;
  const details = [result.compile_output, result.stderr, result.message].filter(Boolean).join('\n').trim();
  return {
    output: result.stdout ?? '',
    error: succeeded ? '' : details || result.status.description,
    seconds: result.time === null ? null : Number(result.time),
    memoryKB: result.memory,
  };
}
