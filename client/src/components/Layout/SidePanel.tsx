import { useState, type ReactNode } from 'react';
import type { CompilerStages } from '../../hooks/useCompilerStages';
import type { CodeEditor } from '../../hooks/useEditorLink';
import CompilerView, { type CompilerTab } from './CompilerView';
import TabList from './TabList';

export type Panel = 'run' | 'compiler';

const PANELS = [
  { id: 'run', label: 'Run' },
  { id: 'compiler', label: 'Compiler' },
] as const;

interface SidePanelProps {
  panel: Panel;
  onPanelChange: (panel: Panel) => void;
  hasCompiler: boolean; // only Z-- is compiled in the browser
  stages: CompilerStages;
  editor: CodeEditor | null;
  children: ReactNode; // the input and output boxes
}

// The column beside the editor: input and output, or what the compiler made of the program.
const SidePanel = ({ panel, onPanelChange, hasCompiler, stages, editor, children }: SidePanelProps) => {
  const [tab, setTab] = useState<CompilerTab>('ast');
  const showCompiler = hasCompiler && panel === 'compiler';

  return (
    <div className="col-span-1 flex flex-col gap-3 min-h-0 min-w-0">
      {hasCompiler && (
        <TabList
          label="Side panel" tabs={PANELS} active={panel} controls="side-panel" onChange={onPanelChange}
          className="self-start gap-1 rounded-lg border border-[#1a1a24] bg-[#0f0f17] p-1"
          tabClassName={active => `rounded-md px-3 py-1 text-xs font-medium ${active ? 'bg-[#2a2a34] text-gray-100' : 'text-gray-400 hover:text-gray-200'}`}
        />
      )}
      <div
        id="side-panel"
        {...(hasCompiler && { role: 'tabpanel', 'aria-labelledby': `side-panel-${panel}` })}
        className={showCompiler ? 'h-[28rem] lg:h-auto lg:flex-1 min-h-0' : 'flex flex-col lg:flex-1 min-h-0'}
      >
        {showCompiler && <CompilerView stages={stages} editor={editor} tab={tab} onTabChange={setTab} />}
        {/* Only hidden, to keep what is typed for a program that waits for input. */}
        <div className={showCompiler ? 'hidden' : 'flex flex-col lg:grid lg:grid-cols-1 lg:grid-rows-2 lg:flex-1 gap-3 sm:gap-6 min-h-0'}>
          {children}
        </div>
      </div>
    </div>
  );
};

export default SidePanel;
