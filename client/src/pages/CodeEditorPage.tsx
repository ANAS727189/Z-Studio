import { useCallback, useEffect, useState } from 'react';
import type { Diagnostic } from '@compiler/compile.js';
import { InputBox, OutputBox, CodeEditorBox, RunBar, Navbar } from '../components/page';
import ExamplesButton from '../components/Layout/ExamplesButton';
import NoticeBar from '../components/Layout/NoticeBar';
import ShareButton from '../components/Layout/ShareButton';
import SidePanel, { type Panel } from '../components/Layout/SidePanel';
import { useCompilation } from '../hooks/useCompilation';
import { useCompilerStages } from '../hooks/useCompilerStages';
import type { CodeEditor } from '../hooks/useEditorLink';
import { useOpenCode } from '../hooks/useOpenCode';
import type { CodeLocation } from '../hooks/useProblems';
import { LANGUAGES, type LanguageKey } from '../lib/languages';
import { runCode, type RunResult } from '../utils/runCode';
import {
  addFile, closeFile, loadEditor, renameFile, storeEditor, switchLanguage,
  type EditorSettings, type WorkspaceFile,
} from '../utils/workspace';

const NO_DIAGNOSTICS: Diagnostic[] = [];

const CodeEditorPage = () => {
  const [initial] = useState(loadEditor);
  const [workspace, setWorkspace] = useState(initial.workspace);
  const [input, setInput] = useState(initial.input);
  const [settings, setSettings] = useState(initial.settings);
  const [result, setResult] = useState<RunResult | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [ranFile, setRanFile] = useState('');
  const [cursorTarget, setCursorTarget] = useState<CodeLocation | null>(null);
  const [panel, setPanel] = useState<Panel>('run');
  const [editor, setEditor] = useState<CodeEditor | null>(null);

  const { files, activeFile } = workspace;
  const { language, code } = files[activeFile];
  const compilation = useCompilation(language, code, activeFile);
  const stages = useCompilerStages(compilation, code, activeFile);
  const { notice, setNotice, openExample } = useOpenCode({
    setWorkspace, input, setInput, onOpen: () => setResult(null),
  });

  useEffect(() => {
    storeEditor({ workspace, input, settings });
  }, [workspace, input, settings]);

  const updateActive = useCallback((change: (file: WorkspaceFile) => Partial<WorkspaceFile>) => {
    setWorkspace(w => {
      const file = w.files[w.activeFile];
      return { ...w, files: { ...w.files, [w.activeFile]: { ...file, ...change(file) } } };
    });
  }, []);

  const set = <K extends keyof EditorSettings>(key: K) => (value: EditorSettings[K]) =>
    setSettings(s => ({ ...s, [key]: value }));

  const handleCompile = async () => {
    setPanel('run');
    setIsCompiling(true);
    setRanFile(activeFile);
    setResult(null);
    setResult(await runCode(language, code, input));
    setIsCompiling(false);
  };

  const goToError = (location: CodeLocation) => {
    setWorkspace(w => ({ ...w, activeFile: ranFile }));
    setCursorTarget({ ...location });
  };

  const handleChange = (value = '') =>
    updateActive(() => (settings.isAutoSave ? { code: value, savedCode: value } : { code: value }));

  const handleSave = useCallback(() => updateActive(file => ({ savedCode: file.code })), [updateActive]);

  const handleReset = () => {
    const template = LANGUAGES[language].template;
    updateActive(() => ({ code: template, savedCode: template }));
  };

  const toggleAutoSave = () => {
    if (!settings.isAutoSave) {
      setWorkspace(w => ({
        ...w,
        files: Object.fromEntries(Object.entries(w.files).map(([name, f]) => [name, { ...f, savedCode: f.code }])),
      }));
    }
    set('isAutoSave')(!settings.isAutoSave);
  };

  const handleLanguageChange = (value: string) => {
    setWorkspace(w => switchLanguage(w, value as LanguageKey));
    setResult(null);
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#060111] lg:overflow-hidden">
      <Navbar
        handleCopy={() => navigator.clipboard.writeText(code)}
        handleReset={handleReset}
        theme={settings.theme}
        setTheme={set('theme')}
        fontSize={settings.fontSize}
        setFontSize={set('fontSize')}
        showMinimap={settings.showMinimap}
        setShowMinimap={set('showMinimap')}
        wordWrap={settings.wordWrap}
        setWordWrap={set('wordWrap')}
        lineNumbers={settings.lineNumbers}
        setLineNumbers={set('lineNumbers')}
        actions={
          <>
            <ExamplesButton onOpen={openExample} />
            <ShareButton language={language} code={code} input={input} onNotice={setNotice} />
          </>
        }
      />
      <RunBar
        activeLanguage={language}
        onLanguageChange={handleLanguageChange}
        onCompile={handleCompile}
        isCompiling={isCompiling}
        isAutoSave={settings.isAutoSave}
        onToggleAutoSave={toggleAutoSave}
      />
      <div className="flex-1 p-3 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-6 min-h-0">
        <div className="col-span-1 lg:col-span-2 flex flex-col min-h-0 h-[60vh] lg:h-auto">
          <CodeEditorBox
            activeLanguage={language}
            files={files}
            diagnostics={compilation?.diagnostics ?? NO_DIAGNOSTICS}
            cursorTarget={cursorTarget}
            activeFile={activeFile}
            setActiveFile={name => setWorkspace(w => ({ ...w, activeFile: name }))}
            onChange={handleChange}
            theme={settings.theme}
            fontSize={settings.fontSize}
            showMinimap={settings.showMinimap}
            wordWrap={settings.wordWrap}
            lineNumbers={settings.lineNumbers}
            onAddFile={() => setWorkspace(w => addFile(w, language))}
            onSave={handleSave}
            onCloseFile={name => setWorkspace(w => closeFile(w, name))}
            onRenameFile={(from, to) => setWorkspace(w => renameFile(w, from, to))}
            onEditorMount={setEditor}
          />
        </div>
        <SidePanel panel={panel} onPanelChange={setPanel} hasCompiler={language === 'zmm'} stages={stages} editor={editor}>
          <div className="min-h-0 h-64 lg:h-auto">
            <InputBox input={input} onChange={setInput} />
          </div>
          <div className="min-h-0 h-64 lg:h-auto">
            <OutputBox
              result={result}
              isLoading={isCompiling}
              onGoToError={files[ranFile]?.language === 'zmm' ? goToError : undefined}
            />
          </div>
        </SidePanel>
      </div>
      <NoticeBar notice={notice} onDismiss={() => setNotice(null)} />
    </div>
  );
};

export default CodeEditorPage;
