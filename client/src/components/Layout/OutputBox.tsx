import React, { useCallback, useLayoutEffect, useRef } from 'react';
import { Button } from '../ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '../ui/card';
import { Loader2, AlertCircle, CheckCircle, Copy, Download, Clock, MemoryStick, Square, Keyboard } from 'lucide-react';
import type { BrowserResult } from '../../utils/runInBrowser';
import type { CodeLocation } from '../../hooks/useProblems';
import ErrorText from './ErrorText';
import OutputText from './OutputText';
import ProgramInput from './ProgramInput';

interface OutputBoxProps {
  result: BrowserResult | null; // null until there is something to show
  isLoading: boolean;
  onInput: (text: string, isLast?: boolean) => void; // what is typed while a program waits for input
  onGoToError?: (location: CodeLocation) => void;
}

const OUTPUT_CUT = 'Output was cut at 1 MB.';
const STOPPED = 'Stopped.';

// Keeps a box scrolled to the end from when shouldFollow becomes true, until the user scrolls up.
function useFollowEnd(shouldFollow: boolean) {
  const box = useRef<HTMLDivElement>(null);
  const isFollowing = useRef(false);
  const lastTop = useRef(0);
  const lastHeight = useRef(0);

  useLayoutEffect(() => {
    if (shouldFollow) isFollowing.current = true;
  }, [shouldFollow]);

  const onScroll = () => {
    const { scrollTop, scrollHeight, clientHeight } = box.current!;
    const isAtEnd = scrollHeight - scrollTop - clientHeight < 2;
    // The browser also moves scrollTop itself when the content changes height.
    if (scrollTop < lastTop.current && scrollHeight === lastHeight.current) isFollowing.current &&= isAtEnd;
    else if (isAtEnd) isFollowing.current = true;
    lastTop.current = scrollTop;
    lastHeight.current = scrollHeight;
  };

  // Smooth scrolling starts so slowly that new output could undo it before onScroll sees it.
  const onWheel = (event: React.WheelEvent) => {
    if (event.deltaY < 0 && box.current!.scrollTop > 0) isFollowing.current = false;
  };

  const content = useCallback((element: HTMLDivElement) => {
    isFollowing.current = false; // the empty box before it was at its end
    const observer = new ResizeObserver(() => {
      if (isFollowing.current) box.current!.scrollTop = box.current!.scrollHeight;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { box, onScroll, onWheel, content };
}

const OutputBox: React.FC<OutputBoxProps> = ({ result, isLoading, onInput, onGoToError }) => {
  const error = result?.error;
  const note = [result?.isCut && OUTPUT_CUT, result?.isStopped && STOPPED].filter(Boolean).join(' ');
  const text = [result?.output.trimEnd(), note, error].filter(Boolean).join('\n\n');
  // A fast program can fail before any output was shown. Its error is at the end too.
  const { box, onScroll, onWheel, content } = useFollowEnd(!!result && (isLoading || (!!error && !!result.output)));
  const ending = !result || isLoading ? '' : error ? 'Run failed.' : result.isStopped ? 'Run stopped.' : 'Run finished.';

  const isWaiting = result?.typing === 'needed';

  const status = isWaiting
    ? { icon: <Keyboard />, text: 'Waiting for input', color: 'text-amber' }
    : isLoading
      ? { icon: <Loader2 className="animate-spin" />, text: 'Executing...', color: 'text-azure' }
      : error
        ? { icon: <AlertCircle />, text: 'Error', color: 'text-coral' }
        : result?.isStopped
          ? { icon: <Square />, text: 'Stopped', color: 'text-soft' }
          : result
            ? { icon: <CheckCircle />, text: 'Output', color: 'text-mint' }
            : { icon: null, text: 'Standard Output', color: '' };

  const handleCopy = () => navigator.clipboard.writeText(text);

  const handleDownload = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'output.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card className={`h-full transition-shadow ${isWaiting ? 'ring-2 ring-amber/70' : ''}`}>
      <CardHeader>
        <div className={`flex items-center gap-2 [&_svg]:size-4 ${status.color}`}>
          {status.icon}
          <h3 className="text-sm font-semibold">{status.text}</h3>
          <p role="status" className="sr-only">{ending}</p>
        </div>
        {text && (
          <div className="flex items-center">
            <Button size="icon" onClick={handleCopy} title="Copy output"><Copy /></Button>
            <Button size="icon" onClick={handleDownload} title="Download output"><Download /></Button>
          </div>
        )}
      </CardHeader>

      <CardContent>
        <div ref={box} tabIndex={-1} onScroll={onScroll} onWheel={onWheel} className="h-full overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed outline-none sm:text-sm">
          {result ? (
            <div ref={content} className="space-y-3">
              {(result.output || result.typing) && (
                <pre className="whitespace-pre-wrap break-words">
                  <OutputText text={result.output} typed={result.typed} />
                  {result.typing && <ProgramInput isNeeded={isWaiting} onSend={onInput} />}
                </pre>
              )}
              {note && <p className="text-soft">{note}</p>}
              {error && (
                <pre className="whitespace-pre-wrap break-words text-coral">
                  <ErrorText text={error} onGoTo={onGoToError} />
                </pre>
              )}
              {!result.output && !error && !note && !isLoading && (
                <p className="text-soft">The program finished without printing anything.</p>
              )}
            </div>
          ) : !isLoading && (
            <p className="text-dim">Output will appear here...</p>
          )}
        </div>
      </CardContent>

      {(isLoading || typeof result?.seconds === 'number') && (
        <CardFooter className="[&_svg]:size-3.5">
          {isLoading && <span>Running</span>}
          {typeof result?.seconds === 'number' && (
            <span className="flex items-center gap-1.5"><Clock />{result.seconds.toFixed(3)}s</span>
          )}
          {typeof result?.memoryKB === 'number' && (
            <span className="flex items-center gap-1.5"><MemoryStick />{result.memoryKB}KB</span>
          )}
        </CardFooter>
      )}
    </Card>
  );
};

export default OutputBox;
