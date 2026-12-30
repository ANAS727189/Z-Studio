import { useEffect, useRef, useState } from 'react';
import { EXAMPLES } from '../../examples';
import { useOpenInEditor } from '../../hooks/useOpenInEditor';
import { useRun } from '../../hooks/useRun';
import OutputText from '../Layout/OutputText';
import ProgramInput from '../Layout/ProgramInput';
import CodeInput from './CodeInput';

const PROGRAMS = ['mandelbrot', 'fizzbuzz', 'bubble-sort', 'hanoi', 'rule-30']
  .map(id => EXAMPLES.find(example => example.id === id)!);

const duration = (seconds: number) =>
  seconds < 1 ? `${Math.max(1, Math.round(seconds * 1000))} ms` : `${seconds.toFixed(1)} s`;

const TryIt = () => {
  const openInEditor = useOpenInEditor();
  const [program, setProgram] = useState(PROGRAMS[0]);
  const [code, setCode] = useState(program.code);
  const { result, isRunning, run, stop, sendInput } = useRun({ canType: true });

  const runRef = useRef(run);
  useEffect(() => {
    runRef.current('zmm', PROGRAMS[0].code, ''); // so there is something to look at
  }, []);

  const pick = (next: typeof program) => {
    setProgram(next);
    setCode(next.code);
    run('zmm', next.code, '');
  };

  const status = result?.typing === 'needed' ? 'Waiting for input'
    : isRunning ? 'Running'
    : result?.error ? 'Stopped at an error'
    : result?.isStopped ? 'Stopped'
    : result?.seconds != null ? `Ran in ${duration(result.seconds)} on your device`
    : '';

  return (
    <div className="try">
      <div className="try-programs" role="group" aria-label="Example programs">
        {PROGRAMS.map(example => (
          <button key={example.id} type="button" aria-pressed={example === program} onClick={() => pick(example)}>
            {example.name}
          </button>
        ))}
      </div>

      <div className="try-panes">
        <CodeInput key={program.id} value={code} onChange={setCode} onRun={() => run('zmm', code, '')} />
        <div className="try-output" role="region" aria-label="Output" tabIndex={0}>
          <pre>{result && <OutputText text={result.output} typed={result.typed} />}</pre>
          {result?.typing && <ProgramInput isNeeded={result.typing === 'needed'} onSend={sendInput} />}
          {result?.error && <p className="try-error">{result.error}</p>}
        </div>
      </div>

      <div className="try-bar">
        <button type="button" className="button-main" onClick={() => (stop ? stop() : run('zmm', code, ''))}>
          {stop ? 'Stop' : 'Run'}
        </button>
        <button type="button" className="button-plain" onClick={() => openInEditor(code)}>Open in the full editor</button>
        <span className="try-status" role="status">{status}</span>
      </div>
    </div>
  );
};

export default TryIt;
