import { isAxiosError } from 'axios';
import axiosInstance from './axiosInstance';
import { LANGUAGES, type LanguageKey } from '../lib/languages';

export interface RunResult {
  output: string;
  error: string;
  seconds: number | null;
  memoryKB: number | null;
}

interface Judge0Output {
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  message: string | null;
  time: string | null;
  memory: number | null;
  status?: { id: number; description: string };
}

const JUDGE0_ACCEPTED = 3;

const failed = (error: string, output = ''): RunResult => ({ output, error, seconds: null, memoryKB: null });

export async function runCode(language: LanguageKey, code: string, stdin: string): Promise<RunResult> {
  try {
    return language === 'zmm' ? await runZmm(code, stdin) : await runJudge0(language, code, stdin);
  } catch (err) {
    if (isAxiosError(err)) {
      const data = err.response?.data;
      if (data?.error) return failed(data.error, data.programOutput);
      return failed("Can't reach the server. It may be waking up, so try again in a minute.");
    }
    return failed(err instanceof Error ? err.message : String(err));
  }
}

async function runZmm(code: string, stdin: string): Promise<RunResult> {
  const { data } = await axiosInstance.post('/zlang/compile', { code, stdin });
  return { output: data.programOutput, error: '', seconds: data.time, memoryKB: null };
}

async function runJudge0(language: LanguageKey, code: string, stdin: string): Promise<RunResult> {
  const { data } = await axiosInstance.post('/judge0/compile', {
    language_id: LANGUAGES[language].judge0Id,
    source_code: code,
    stdin,
  });
  const result: Judge0Output = data.output;

  // Judge0 answers 200 even when the program does not compile or crashes.
  const succeeded = !result.status || result.status.id === JUDGE0_ACCEPTED;
  const details = [result.compile_output, result.stderr, result.message].filter(Boolean).join('\n').trim();
  return {
    output: result.stdout ?? '',
    error: succeeded ? '' : details || result.status!.description,
    seconds: result.time === null ? null : Number(result.time),
    memoryKB: result.memory,
  };
}
