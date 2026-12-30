import React, { useCallback, useLayoutEffect, useRef } from 'react';
import { Card, CardContent, CardHeader } from '../ui/card';
import { Monitor, Loader2, AlertCircle, CheckCircle, Copy, Download, Clock, MemoryStick, Square, Keyboard } from 'lucide-react';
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
    ? { icon: <Keyboard className="w-4 h-4 text-amber-300" />, text: 'Waiting for input', color: 'text-amber-300' }
    : isLoading
    ? { icon: <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />, text: 'Executing...', color: 'text-blue-400' }
    : error
      ? { icon: <AlertCircle className="w-4 h-4 text-red-400" />, text: 'Error', color: 'text-red-400' }
      : result?.isStopped
        ? { icon: <Square className="w-4 h-4 text-gray-400" />, text: 'Stopped', color: 'text-gray-300' }
      : result
        ? { icon: <CheckCircle className="w-4 h-4 text-green-400" />, text: 'Output', color: 'text-green-400' }
        : { icon: <Monitor className="w-4 h-4 text-gray-400" />, text: 'Standard Output', color: 'text-gray-400' };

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
    <Card className="h-full bg-[#0f0f17] border-[#1a1a24] shadow-lg flex flex-col w-full">
      <CardHeader className="bg-[#1a1a24] border-b border-[#2a2a34] py-2 sm:py-3 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            {status.icon}
            <h3 className={`text-sm font-semibold ${status.color}`}>
              {status.text}
            </h3>
            <p role="status" className="sr-only">{ending}</p>
          </div>
          <div className="flex items-center space-x-1">
            {text && (
              <button
                onClick={handleCopy}
                className="p-1 text-gray-400 hover:text-gray-200 hover:bg-[#2a2a34] rounded transition-colors"
                title="Copy output"
              >
                <Copy className="w-3 h-3" />
              </button>
            )}
            {text && (
              <button
                onClick={handleDownload}
                className="p-1 text-gray-400 hover:text-gray-200 hover:bg-[#2a2a34] rounded transition-colors"
                title="Download output"
              >
                <Download className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="p-0 flex-1 flex flex-col min-h-0">
        <div className="flex-1 overflow-hidden">
          <div ref={box} tabIndex={-1} onScroll={onScroll} onWheel={onWheel} className="p-3 sm:p-4 h-full outline-none overflow-y-auto scrollbar-thin scrollbar-thumb-[#2a2a34] scrollbar-track-[#0f0f17]">
            {isLoading && !result ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <Loader2 className="w-6 h-6 sm:w-8 sm:h-8 text-blue-400 animate-spin mx-auto mb-3 sm:mb-4" />
                  <p className="text-gray-400 text-xs sm:text-sm">Executing code...</p>
                  <div className="mt-2 text-xs text-gray-500">
                    <span className="hidden sm:inline">This may take a few moments...</span>
                    <span className="sm:hidden">Please wait...</span>
                  </div>
                </div>
              </div>
            ) : result ? (
              <div ref={content} className="space-y-3 font-mono text-xs sm:text-sm leading-relaxed">
                {(result.output || result.typing) && (
                  <pre className="whitespace-pre-wrap break-words text-gray-100 bg-[#1a1a24] p-2 sm:p-3 rounded-lg border border-[#2a2a34]">
                    <OutputText text={result.output} />
                    {result.typing && <ProgramInput isNeeded={isWaiting} onSend={onInput} />}
                  </pre>
                )}
                {note && <p className="text-gray-400">{note}</p>}
                {error && (
                  <pre className="whitespace-pre-wrap break-words text-red-400 bg-red-900/10 p-2 sm:p-3 rounded-lg border border-red-400/20">
                    <ErrorText text={error} onGoTo={onGoToError} />
                  </pre>
                )}
                {!result.output && !error && !note && !isLoading && (
                  <p className="text-gray-500">The program finished without printing anything.</p>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-center">
                <div>
                  <Monitor className="w-8 h-8 sm:w-12 sm:h-12 text-gray-600 mx-auto mb-3 sm:mb-4" />
                  <p className="text-gray-400 text-xs sm:text-sm">
                    <span className="hidden sm:inline">Output will appear here...</span>
                    <span className="sm:hidden">Output here...</span>
                  </p>
                  <p className="text-gray-600 text-xs mt-1">
                    <span className="hidden sm:inline">Click "Run Code" to execute</span>
                    <span className="sm:hidden">Click "Run" to execute</span>
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>

      <div className="bg-[#1a1a24] border-t border-[#2a2a34] px-3 sm:px-4 py-2 flex-shrink-0">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2 sm:space-x-4">
            {typeof result?.seconds === 'number' && (
              <div className="flex items-center space-x-1 text-gray-400">
                <Clock className="w-3 h-3" />
                <span>{result.seconds.toFixed(3)}s</span>
              </div>
            )}
            {typeof result?.memoryKB === 'number' && (
              <div className="flex items-center space-x-1 text-gray-400">
                <MemoryStick className="w-3 h-3" />
                <span>{result.memoryKB}KB</span>
              </div>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${isWaiting ? 'bg-amber-300' : isLoading ? 'bg-blue-400' : 'bg-green-400'}`}></div>
            <span className="text-gray-400">{isWaiting ? 'Waiting' : isLoading ? 'Running' : 'Ready'}</span>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default OutputBox;