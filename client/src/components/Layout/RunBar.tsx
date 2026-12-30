import { useRef, type MouseEvent } from 'react';
import { Button } from '../ui/button';
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectContent
} from "../../components/ui/select";
import { Play, Loader2, Square } from 'lucide-react';
import { LANGUAGE_KEYS, LANGUAGES, type LanguageKey } from '../../lib/languages';

const DOUBLE_CLICK_MS = 500;

interface RunBarProps {
  activeLanguage: LanguageKey;
  onLanguageChange: (language: LanguageKey) => void;
  onRun: () => void;
  onStop?: () => void; // only while something that can be stopped is running
  isRunning: boolean;
  isAutoSave: boolean;
  onToggleAutoSave: () => void;
}

const RunBar = ({ activeLanguage, onLanguageChange, onRun, onStop, isRunning, isAutoSave, onToggleAutoSave }: RunBarProps) => {
  const clickedAt = useRef(0);

  const handleClick = (event: MouseEvent) => {
    // Run turns into Stop and back, so the second half of a double click would undo the first.
    if (event.detail === 2 && event.timeStamp - clickedAt.current < DOUBLE_CLICK_MS) return;
    clickedAt.current = event.timeStamp;
    (onStop ?? onRun)();
  };

  return (
    <div className="flex h-12 items-center gap-2 px-3 sm:px-4 lg:h-14">
      <Select value={activeLanguage} onValueChange={onLanguageChange}>
        <SelectTrigger aria-label="Language" className="w-32">
          <SelectValue placeholder="Select language" />
        </SelectTrigger>
        <SelectContent>
          {LANGUAGE_KEYS.map(key => <SelectItem key={key} value={key}>{LANGUAGES[key].name}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button
        role="switch"
        aria-checked={isAutoSave}
        aria-label="Auto-save"
        onClick={onToggleAutoSave}
        className="gap-1 px-3 max-[379px]:hidden"
      >
        Auto-save: <span className={`w-7 text-left ${isAutoSave ? 'text-azure' : ''}`}>{isAutoSave ? 'ON' : 'OFF'}</span>
      </Button>
      {/* One button for both, so that it keeps the focus when Run becomes Stop. */}
      <Button
        variant={onStop ? 'danger' : 'default'}
        onClick={handleClick}
        onKeyDown={event => event.repeat && event.preventDefault()} // a held key would flip Run and Stop
        disabled={isRunning && !onStop}
        className="ml-auto w-24 sm:w-32"
      >
        {onStop ? (
          <>
            <Square className="fill-current" />
            Stop
          </>
        ) : (
          <>
            {isRunning ? <Loader2 className="animate-spin" /> : <Play className="fill-current" />}
            <span className="hidden sm:inline">{isRunning ? 'Running...' : 'Run Code'}</span>
            <span className="sm:hidden">Run</span>
          </>
        )}
      </Button>
    </div>
  );
};

export default RunBar;
