import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Editor, { type BeforeMount, type OnMount } from '@monaco-editor/react';
import type { editor as MonacoEditor } from 'monaco-editor';
import { AlertCircle, CheckCircle2, FolderOpen, Loader2, Maximize2, Minimize2, X } from 'lucide-react';
import type { Diagnostic } from '@compiler/compile.js';
import { useFileRename, type Rename } from '../../hooks/useFileRename';
import { goTo, useProblems, type CodeLocation, type EditorInstance } from '../../hooks/useProblems';
import { editorOptions } from '../../lib/editorOptions';
import { LANGUAGES } from '../../lib/languages';
import { registerZmmLanguage } from '../../lib/zmmLanguage';
import { THEMES } from '../../themes/page';
import type { EditorSettings, Workspace } from '../../utils/workspace';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader } from '../ui/card';
import FileItem from './FileItem';

interface CodeEditorBoxProps {
  workspace: Workspace;
  settings: EditorSettings;
  diagnostics: Diagnostic[];
  cursorTarget: CodeLocation | null; // moves the cursor there whenever it is set
  onChange: (value: string | undefined) => void;
  onSave: () => void;
  onSelectFile: (name: string) => void;
  onAddFile: () => void;
  onCloseFile: (name: string) => void;
  onRenameFile: (from: string, to: string) => void;
  onEditorMount: (editor: MonacoEditor.IStandaloneCodeEditor) => void;
}

// Encoded, because a file can be renamed to anything.
const modelPath = (fileName: string) => encodeURIComponent(fileName);

const prepareMonaco: BeforeMount = monaco => {
  registerZmmLanguage(monaco);
  for (const { id, data } of THEMES) {
    if (data) monaco.editor.defineTheme(id, data);
  }
};

const CodeEditorBox = ({
  workspace, settings, diagnostics, cursorTarget,
  onChange, onSave, onSelectFile, onAddFile, onCloseFile, onRenameFile, onEditorMount,
}: CodeEditorBoxProps) => {
  const { files, activeFile } = workspace;
  const { language, code } = files[activeFile];
  const [instance, setInstance] = useState<EditorInstance | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showExplorer, setShowExplorer] = useState(false);
  const [cursor, setCursor] = useState({ lineNumber: 1, column: 1 });
  const { problems, goToNextProblem } = useProblems(instance, diagnostics);
  const renaming = useFileRename(onRenameFile);
  const options = useMemo(() => editorOptions(settings), [settings]);

  // Forget closed and renamed files, or a new file with an old name would get the old text back.
  useEffect(() => {
    if (!instance) return;
    const { monaco } = instance;
    const open = new Set(Object.keys(files).map(name => monaco.Uri.parse(modelPath(name)).toString()));
    monaco.editor.getModels()
      .filter((model: MonacoEditor.ITextModel) => !open.has(model.uri.toString()))
      .forEach((model: MonacoEditor.ITextModel) => model.dispose());
  }, [instance, files]);

  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    tabs.current?.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeFile]);

  // The save shortcut is bound once, so it must look up the current handler each time.
  const onSaveRef = useRef(onSave);
  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  // Runs after the editor has switched to the right tab, because its effects come first.
  useEffect(() => {
    if (instance && cursorTarget) goTo(instance, cursorTarget);
  }, [instance, cursorTarget]);

  const handleMount: OnMount = (editor, monaco) => {
    setInstance({ editor, monaco });
    onEditorMount(editor);
    // Widths measured before the font arrives would put the cursor in the wrong place.
    document.fonts.load('1em Recursive').then(() => monaco.editor.remeasureFonts());
    const showPosition = () => setCursor(editor.getPosition() ?? { lineNumber: 1, column: 1 });
    editor.onDidChangeCursorPosition(showPosition);
    editor.onDidChangeModel(showPosition); // switching files moves the cursor without the event above
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => onSaveRef.current());
  };

  const closeFile = (name: string) => {
    flushSync(() => onCloseFile(name));
    // The button that had the focus may be gone.
    if (document.activeElement === document.body) tabs.current?.querySelector<HTMLElement>('[data-active] button')?.focus();
  };

  // Keyed by position, so that a renamed file keeps its elements and the focus.
  const fileItems = (place: Rename['place'], className: string, nameClassName: string) =>
    Object.entries(files).map(([name, file], i) => (
      <FileItem
        key={i}
        file={name}
        place={place}
        isActive={name === activeFile}
        isUnsaved={place === 'tab' && file.code !== file.savedCode}
        renaming={renaming}
        className={className}
        nameClassName={nameClassName}
        onSelect={() => onSelectFile(name)}
        onClose={() => closeFile(name)}
      />
    ));

  return (
    <Card className={isFullscreen ? 'fixed inset-0 z-50 rounded-none' : 'h-full'}>
      <CardHeader className="h-13 pl-2">
        <div className="flex h-full min-w-0 items-start gap-1 pt-2.5" {...renaming.finishAfterClick}>
          <div
            ref={tabs} role="group" aria-label="Files"
            className="flex h-full min-w-0 items-start gap-1 overflow-x-auto overflow-y-hidden [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]"
          >
            {fileItems('tab', 'shrink-0', 'max-w-48')}
          </div>
          <Button size="icon" aria-label="New file" onClick={onAddFile} className="shrink-0 focus-visible:-outline-offset-2">
            <span className="text-2xl leading-none">+</span>
          </Button>
        </div>
        <div className="flex items-center">
          <Button
            size="sm"
            onClick={() => setShowExplorer(!showExplorer)}
            aria-expanded={showExplorer}
            className={`hidden sm:flex ${showExplorer ? 'text-azure' : ''}`}
          >
            <FolderOpen />
            Explorer
          </Button>
          <Button size="icon" onClick={() => setIsFullscreen(!isFullscreen)} aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}>
            {isFullscreen ? <Minimize2 /> : <Maximize2 />}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="relative flex pb-8">
        {showExplorer && (
          <div className="hidden w-56 shrink-0 overflow-y-auto border-r border-line p-2 sm:block">
            <div className="mb-1 flex items-center justify-between pl-3">
              <h4 className="text-sm font-semibold">Explorer</h4>
              <Button size="icon" onClick={() => setShowExplorer(false)} aria-label="Close explorer"><X /></Button>
            </div>
            <div {...renaming.finishAfterClick}>{fileItems('explorer', '', 'min-w-0 flex-1')}</div>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <Editor
            height="100%"
            className="scroll-mt-20" // stay clear of the navbar when scrolled to
            path={modelPath(activeFile)} // one undo history per file
            language={LANGUAGES[language].monacoId ?? language}
            theme={settings.theme}
            value={code}
            onChange={onChange}
            beforeMount={prepareMonaco}
            onMount={handleMount}
            loading={<Loader2 aria-label="Loading the editor" className="size-6 animate-spin text-azure" />}
            options={options}
          />
        </div>
        <div className="absolute inset-x-0 bottom-0 flex h-8 items-center justify-between border-t border-line px-4 text-xs text-soft [&_svg]:size-3.5">
          {problems.length > 0 ? (
            <button
              type="button"
              onClick={goToNextProblem}
              title="Go to next problem (F8)"
              className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-sm text-coral hover:text-snow focus-visible:outline-2 focus-visible:outline-azure"
            >
              <AlertCircle />
              {problems.length} {problems.length === 1 ? 'problem' : 'problems'}
            </button>
          ) : (
            <span className="flex items-center gap-1.5"><CheckCircle2 className="text-mint" />Ready</span>
          )}
          <span>Ln {cursor.lineNumber}, Col {cursor.column}</span>
        </div>
      </CardContent>
    </Card>
  );
};

export default CodeEditorBox;
