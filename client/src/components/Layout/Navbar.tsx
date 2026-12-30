import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, FileText, Grid3x3, Minus, Plus, RotateCcw, Settings, WrapText } from 'lucide-react';
import { THEMES } from '../../themes/page';
import type { EditorSettings } from '../../utils/workspace';
import Logo from '../landing/Logo';
import { Button } from '../ui/button';
import CatPicture from './CatPicture';

const ROW = 'w-full justify-start';

const SMALLEST_FONT = 10;
const LARGEST_FONT = 24;

interface NavbarProps {
  settings: EditorSettings;
  onSettingsChange: (change: Partial<EditorSettings>) => void;
  onCopy: () => void;
  onReset: () => void;
  actions?: ReactNode;
}

const Navbar = ({ settings, onSettingsChange, onCopy, onReset, actions }: NavbarProps) => {
  const { theme, fontSize } = settings;
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  const close = () => {
    setIsSettingsOpen(false);
    menu.current!.querySelector('button')!.focus(); // the gear
  };

  useEffect(() => {
    if (!isSettingsOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!menu.current!.contains(event.target as Node)) setIsSettingsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isSettingsOpen]);

  const closeAfter = (action: () => void) => () => {
    action();
    close();
  };

  const viewOptions = [
    { key: 'showMinimap', label: 'Minimap', icon: Grid3x3 },
    { key: 'wordWrap', label: 'Word Wrap', icon: WrapText },
    { key: 'lineNumbers', label: 'Line Numbers', icon: FileText },
  ] as const;

  return (
    <nav className="sticky top-0 z-50 flex h-14 items-center justify-between gap-2 bg-navy px-3 sm:px-4 lg:flex-1 lg:pr-0">
      <div className="flex items-center gap-3 sm:gap-6">
        <Link
          to="/"
          aria-label="Z Studio, home page"
          className="flex items-center gap-2 whitespace-nowrap rounded-lg text-lg font-bold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-azure"
        >
          <Logo className="h-7" />
          <span className="max-[359px]:hidden">Z Studio</span>
        </Link>
        <Link to="/docs" className="rounded-lg hover:text-azure focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-azure">
          Docs
        </Link>
        <CatPicture />
      </div>
      <div className="flex items-center sm:gap-1">
        {actions}
        <div ref={menu} className="relative">
          <Button
            size="icon"
            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            aria-label="Settings"
            aria-expanded={isSettingsOpen}
            className={`size-9 ${isSettingsOpen ? 'bg-line text-snow' : ''}`}
          >
            <Settings />
          </Button>
          {isSettingsOpen && (
            <div className="absolute right-0 top-full mt-2 grid max-h-[calc(100dvh-5rem)] w-72 gap-x-4 gap-y-5 overflow-y-auto rounded-2xl border border-line bg-raised p-4 shadow-xl shadow-ink/40 md:w-[30rem] md:grid-cols-2">
              <div className="space-y-5">
                <section>
                  <h4 className="mb-1 px-3 text-sm font-semibold">Actions</h4>
                  <Button size="sm" onClick={closeAfter(onCopy)} className={ROW}><Copy />Copy Code</Button>
                  <Button size="sm" onClick={closeAfter(onReset)} className={ROW}><RotateCcw />Reset Code</Button>
                </section>
                <section>
                  <h4 className="mb-1 px-3 text-sm font-semibold">View Options</h4>
                  {viewOptions.map(({ key, label, icon: Icon }) => (
                    <Button key={key} size="sm" onClick={() => onSettingsChange({ [key]: !settings[key] })} className={ROW}>
                      <Icon />{label} <span className={`ml-auto ${settings[key] ? 'text-azure' : ''}`}>{settings[key] ? 'On' : 'Off'}</span>
                    </Button>
                  ))}
                </section>
                <section>
                  <h4 className="mb-1 px-3 text-sm font-semibold">Font Size</h4>
                  <div className="flex items-center gap-1 px-1">
                    <Button size="icon" onClick={() => onSettingsChange({ fontSize: Math.max(SMALLEST_FONT, fontSize - 1) })} aria-label="Smaller font"><Minus /></Button>
                    <span className="w-8 text-center font-mono text-sm">{fontSize}</span>
                    <Button size="icon" onClick={() => onSettingsChange({ fontSize: Math.min(LARGEST_FONT, fontSize + 1) })} aria-label="Larger font"><Plus /></Button>
                  </div>
                </section>
              </div>
              <section>
                <h4 className="mb-1 px-3 text-sm font-semibold">Editor Theme</h4>
                {THEMES.map(({ id, name, background }) => (
                  <Button
                    key={id}
                    size="sm"
                    aria-pressed={theme === id}
                    onClick={closeAfter(() => onSettingsChange({ theme: id }))}
                    className={`${ROW} ${theme === id ? 'text-snow' : ''}`}
                  >
                    <span className="size-4 rounded-full border border-dim" style={{ backgroundColor: background }} />
                    {name}
                    {theme === id && <Check className="ml-auto text-azure" />}
                  </Button>
                ))}
              </section>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
