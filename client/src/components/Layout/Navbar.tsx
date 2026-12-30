import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, FileText, Grid3x3, Minus, Plus, RotateCcw, Settings, WrapText } from 'lucide-react';
import Logo from '../landing/Logo';
import { Button } from '../ui/button';
import CatPicture from './CatPicture';

const THEMES = [
  { value: 'z-studio', label: 'Z Studio', bg: '#171d30' },
  { value: 'dracula', label: 'Dracula', bg: '#282a36' },
  { value: 'vs-dark', label: 'Dark', bg: '#1e1e1e' },
  { value: 'vs-light', label: 'Light', bg: '#ffffff' },
  { value: 'hc-black', label: 'High Contrast', bg: '#000000' },
  { value: 'monokai', label: 'Monokai', bg: '#272822' },
  { value: 'solarized-dark', label: 'Solarized Dark', bg: '#002b36' },
  { value: 'solarized-light', label: 'Solarized Light', bg: '#fdf6e3' },
  { value: 'github-dark', label: 'GitHub Dark', bg: '#0d1117' },
  { value: 'github-light', label: 'GitHub Light', bg: '#ffffff' },
  { value: 'night-owl', label: 'Night Owl', bg: '#011627' },
];

const ROW = 'w-full justify-start';

interface NavbarProps {
  handleCopy: () => void;
  handleReset: () => void;
  theme: string;
  setTheme: (theme: string) => void;
  fontSize: number;
  setFontSize: (size: number) => void;
  showMinimap: boolean;
  setShowMinimap: (value: boolean) => void;
  wordWrap: boolean;
  setWordWrap: (value: boolean) => void;
  lineNumbers: boolean;
  setLineNumbers: (value: boolean) => void;
  actions?: ReactNode;
}

const Navbar = ({
  handleCopy,
  handleReset,
  theme,
  setTheme,
  fontSize,
  setFontSize,
  showMinimap,
  setShowMinimap,
  wordWrap,
  setWordWrap,
  lineNumbers,
  setLineNumbers,
  actions
}: NavbarProps) => {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const settings = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isSettingsOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!settings.current!.contains(event.target as Node)) setIsSettingsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsSettingsOpen(false);
      settings.current!.querySelector('button')!.focus();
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
    setIsSettingsOpen(false);
  };

  const viewOptions = [
    { label: 'Minimap', icon: Grid3x3, isOn: showMinimap, set: setShowMinimap },
    { label: 'Word Wrap', icon: WrapText, isOn: wordWrap, set: setWordWrap },
    { label: 'Line Numbers', icon: FileText, isOn: lineNumbers, set: setLineNumbers },
  ];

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
        <div ref={settings} className="relative">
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
                  <Button size="sm" onClick={closeAfter(handleCopy)} className={ROW}><Copy />Copy Code</Button>
                  <Button size="sm" onClick={closeAfter(handleReset)} className={ROW}><RotateCcw />Reset Code</Button>
                </section>
                <section>
                  <h4 className="mb-1 px-3 text-sm font-semibold">View Options</h4>
                  {viewOptions.map(({ label, icon: Icon, isOn, set }) => (
                    <Button key={label} size="sm" onClick={() => set(!isOn)} className={ROW}>
                      <Icon />{label} <span className={`ml-auto ${isOn ? 'text-azure' : ''}`}>{isOn ? 'On' : 'Off'}</span>
                    </Button>
                  ))}
                </section>
                <section>
                  <h4 className="mb-1 px-3 text-sm font-semibold">Font Size</h4>
                  <div className="flex items-center gap-1 px-1">
                    <Button size="icon" onClick={() => setFontSize(Math.max(10, fontSize - 1))} aria-label="Smaller font"><Minus /></Button>
                    <span className="w-8 text-center font-mono text-sm">{fontSize}</span>
                    <Button size="icon" onClick={() => setFontSize(Math.min(24, fontSize + 1))} aria-label="Larger font"><Plus /></Button>
                  </div>
                </section>
              </div>
              <section>
                <h4 className="mb-1 px-3 text-sm font-semibold">Theme</h4>
                {THEMES.map(({ value, label, bg }) => (
                  <Button
                    key={value}
                    size="sm"
                    aria-pressed={theme === value}
                    onClick={closeAfter(() => setTheme(value))}
                    className={`${ROW} ${theme === value ? 'text-snow' : ''}`}
                  >
                    <span className="size-4 rounded-full border border-dim" style={{ backgroundColor: bg }} />
                    {label}
                    {theme === value && <Check className="ml-auto text-azure" />}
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
