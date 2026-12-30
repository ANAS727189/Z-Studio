import React, { useState, useCallback, useEffect, useMemo, useRef, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import Editor from "@monaco-editor/react";
import type { BeforeMount, OnMount } from "@monaco-editor/react";
import { registerZmmLanguage } from '../../lib/zmmLanguage';
import { goTo, useProblems, type CodeLocation, type EditorInstance } from '../../hooks/useProblems';
import type { Diagnostic } from '@compiler/compile.js';
import type { WorkspaceFile } from '../../utils/workspace';
import { Card, CardContent, CardHeader } from "../ui/card";
import { Button } from "../ui/button";
import type { editor as MonacoEditor } from 'monaco-editor';
import { AlertCircle, CheckCircle2, FolderOpen, Loader2, Maximize2, Minimize2, X } from "lucide-react";
import {
  zStudioTheme,
  draculaTheme,
  githubDarkTheme,
  githubLightTheme,
  solarizedDarkTheme,
  solarizedLightTheme,
  monokaiTheme,
  nightOwlTheme
} from '../../themes/page';

interface CodeEditorBoxProps {
  activeLanguage: string;
  files: Record<string, WorkspaceFile>;
  activeFile: string;
  diagnostics: Diagnostic[];
  cursorTarget: CodeLocation | null; // moves the cursor there whenever it is set
  setActiveFile: (file: string) => void;
  onChange: (value: string | undefined) => void;
  theme: string;
  fontSize: number;
  showMinimap: boolean;
  wordWrap: boolean;
  lineNumbers: boolean;
  onAddFile: () => void;
  onSave: () => void;
  onCloseFile: (fileName: string) => void;
  onRenameFile: (oldName: string, newName: string) => void;
  onEditorMount: (editor: MonacoEditor.IStandaloneCodeEditor) => void;
}

interface Rename {
  file: string;
  value: string;
  place: 'tab' | 'explorer'; // each shows the file, but only one can have the focus
}

// Encoded, because a file can be renamed to anything.
const modelPath = (fileName: string) => encodeURIComponent(fileName);

const CodeEditorBox: React.FC<CodeEditorBoxProps> = ({ 
  activeLanguage, 
  files, 
  activeFile, 
  diagnostics,
  cursorTarget,
  setActiveFile, 
  onChange, 
  theme,
  fontSize,
  showMinimap,
  wordWrap,
  lineNumbers,
  onAddFile,
  onSave,
  onCloseFile,
  onRenameFile,
  onEditorMount
}) => {
  const [instance, setInstance] = useState<EditorInstance | null>(null);
  const { problems, goToNextProblem } = useProblems(instance, diagnostics);

  // Forget closed and renamed files, or a new file with an old name would get the old text back.
  useEffect(() => {
    if (!instance) return;
    const { monaco } = instance;
    const open = new Set(Object.keys(files).map(name => monaco.Uri.parse(modelPath(name)).toString()));
    monaco.editor.getModels()
      .filter((model: MonacoEditor.ITextModel) => !open.has(model.uri.toString()))
      .forEach((model: MonacoEditor.ITextModel) => model.dispose());
  }, [instance, files]);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showExplorer, setShowExplorer] = useState(false);
  const [currentLine, setCurrentLine] = useState(1);
  const [currentColumn, setCurrentColumn] = useState(1);
  const [rename, setRename] = useState<Rename | null>(null);

  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    tabsRef.current?.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeFile]);

  const langMap = useMemo(() => ({
    'cpp': 'cpp',
    'c': 'c',
    'zmm': 'z--',
    'java': 'java',
    'python': 'python',
    'javascript': 'javascript',
    'rust': 'rust',
    'go': 'go'
  }), []);

  const getMonacoLanguage = useCallback((lang: string): string => {
    return langMap[lang as keyof typeof langMap] || 'javascript';
  }, [langMap]);

  // The save shortcut is bound once, so it must look up the current handler each time.
  const onSaveRef = useRef(onSave);
  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  // Runs after the editor has switched to the right tab, because its effects come first.
  useEffect(() => {
    if (instance && cursorTarget) goTo(instance, cursorTarget);
  }, [instance, cursorTarget]);

  const handleEditorWillMount: BeforeMount = (monaco) => {
    registerZmmLanguage(monaco);
    const themes = {
      'z-studio': zStudioTheme,
      'dracula': draculaTheme,
      'github-dark': githubDarkTheme,
      'github-light': githubLightTheme,
      'solarized-dark': solarizedDarkTheme,
      'solarized-light': solarizedLightTheme,
      'monokai': monokaiTheme,
      'night-owl': nightOwlTheme,
    };
    Object.entries(themes).forEach(([name, data]) => {
      monaco.editor.defineTheme(name, data as MonacoEditor.IStandaloneThemeData);
    });
  };

  const handleEditorDidMount: OnMount = (editor, monaco) => {
    setInstance({ editor, monaco });
    onEditorMount(editor);
    // Widths measured before the font arrives would put the cursor in the wrong place.
    document.fonts.load('1em Recursive').then(() => monaco.editor.remeasureFonts());
    const showPosition = () => {
      const position = editor.getPosition();
      setCurrentLine(position?.lineNumber ?? 1);
      setCurrentColumn(position?.column ?? 1);
    };
    editor.onDidChangeCursorPosition(showPosition);
    editor.onDidChangeModel(showPosition); // switching files moves the cursor without the event above
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => onSaveRef.current());
  };

  const finishRename = () => {
    if (rename) onRenameFile(rename.file, rename.value);
    setRename(null);
  };

  // Ending a rename changes the width of its tab. If the mouse button going down did that, by taking the
  // focus, the other tabs would move and the click would miss. So the rename ends after the click instead.
  const finishRenameAfterClick = {
    onMouseDown: (event: MouseEvent) => {
      if (rename && !(event.target instanceof HTMLInputElement)) event.preventDefault();
    },
    onClick: (event: MouseEvent) => {
      if (!(event.target instanceof HTMLInputElement)) finishRename();
    },
  };

  const handleClose = (event: MouseEvent, file: string) => {
    event.stopPropagation();
    flushSync(() => {
      if (rename?.file === file) setRename(null);
      else finishRename();
      onCloseFile(file);
    });
    // The button that had the focus may be gone.
    if (document.activeElement === document.body) tabsRef.current?.querySelector<HTMLElement>('[data-active] button')?.focus();
  };

  const fileName = (file: string, place: Rename['place'], className: string) =>
    rename?.file === file && rename.place === place ? (
      <input
        type="text"
        aria-label="File name"
        value={rename.value}
        onChange={event => setRename({ ...rename, value: event.target.value })}
        onKeyDown={event => {
          if (event.key !== 'Enter' && event.key !== 'Escape') return;
          const tab = event.currentTarget.parentElement!;
          flushSync(() => (event.key === 'Enter' ? finishRename() : setRename(null)));
          tab.querySelector('button')?.focus();
        }}
        onBlur={finishRename}
        onClick={event => event.stopPropagation()}
        autoFocus
        className={`min-w-0 rounded-sm bg-deep px-1 text-snow outline-2 outline-azure ${className}`}
      />
    ) : (
      <button
        type="button"
        aria-current={activeFile === file || undefined}
        title="Double-click or press F2 to rename"
        onDoubleClick={() => setRename({ file, value: file, place })}
        onKeyDown={event => event.key === 'F2' && setRename({ file, value: file, place })}
        className={`truncate text-left cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-azure ${className}`}
      >
        {file}
      </button>
    );

  const editorOptions = useMemo(() => ({
    fontSize: fontSize,
    minimap: { enabled: showMinimap },
    scrollBeyondLastLine: false,
    automaticLayout: true,
    fixedOverflowWidgets: true, // or the card cuts off messages on the first lines
    wordWrap: wordWrap ? 'on' as const : 'off' as const,
    lineNumbers: lineNumbers ? 'on' as const : 'off' as const,
    glyphMargin: false,
    overviewRulerBorder: false,
    hideCursorInOverviewRuler: true, // it looks like one more problem
    renderFinalNewline: 'on' as const,
    folding: true,
    lineNumbersMinChars: 3,
    scrollbar: {
      vertical: 'auto' as const,
      horizontal: 'auto' as const,
      useShadows: false,
      verticalScrollbarSize: 12,
      horizontalScrollbarSize: 12,
      verticalSliderSize: 12,
      horizontalSliderSize: 12
    },
    quickSuggestions: true,
    parameterHints: { enabled: true },
    suggestOnTriggerCharacters: true,
    acceptSuggestionOnEnter: 'on' as const,
    tabCompletion: 'on' as const,
    wordBasedSuggestions: 'currentDocument' as const,
    theme: theme,
    padding: { top: 12, bottom: 12 },
    cursorBlinking: 'smooth' as const,
    cursorSmoothCaretAnimation: 'on' as const,
    smoothScrolling: true,
    contextmenu: true,
    mouseWheelZoom: true,
    bracketPairColorization: { enabled: true },
    guides: {
      bracketPairs: true,
      indentation: true,
      highlightActiveIndentation: true
    },
    renderWhitespace: 'selection' as const,
    renderControlCharacters: true,
    fontLigatures: false,
    fontFamily: 'Recursive, ui-monospace, monospace',
    fontVariations: "'MONO' 1, 'CASL' 0.6",
    matchBrackets: 'always' as const,
    autoClosingBrackets: 'always' as const,
    autoClosingQuotes: 'always' as const,
    autoSurround: 'languageDefined' as const,
    codeLens: true,
    colorDecorators: true,
    dragAndDrop: true,
    formatOnPaste: true,
    formatOnType: true,
    hover: { enabled: true },
    links: true,
    occurrencesHighlight: 'singleFile' as const,
    peekWidgetDefaultFocus: 'tree' as const,
    quickSuggestionsDelay: 10,
    renderLineHighlight: 'all' as const,
    rulers: [],
    selectionHighlight: true,
    showFoldingControls: 'always' as const,
    showUnused: true,
    snippetSuggestions: 'top' as const,
    tabSize: 2,
    insertSpaces: true,
    detectIndentation: true,
    useTabStops: true,
  }), [fontSize, showMinimap, wordWrap, lineNumbers, theme]);

  const closeButton = (file: string) => (
    <button
      type="button"
      aria-label={`Close ${file}`}
      onClick={event => handleClose(event, file)}
      className="shrink-0 cursor-pointer rounded-full p-1 text-soft hover:text-coral focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-azure"
    >
      <X className="size-3.5" />
    </button>
  );

  return (
    <Card className={isFullscreen ? 'fixed inset-0 z-50 rounded-none' : 'h-full'}>
      <CardHeader className="h-13 pl-2">
        <div
          ref={tabsRef} role="group" aria-label="Files" {...finishRenameAfterClick}
          className="flex h-full min-w-0 items-start gap-1 overflow-x-auto overflow-y-hidden pt-2.5 [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]"
        >
          {/* Keyed by position, so that a renamed tab keeps its elements and the focus. */}
          {Object.keys(files).map((file, i) => (
            <div
              key={i}
              data-active={activeFile === file || undefined}
              className={`flex h-8 shrink-0 items-center gap-1 rounded-full pl-3 pr-1.5 text-sm cursor-pointer transition-colors ${activeFile === file ? 'bg-line text-snow' : 'text-soft hover:text-snow'}`}
              onClick={() => setActiveFile(file)}
            >
              {fileName(file, 'tab', 'max-w-48')}
              {activeFile === file && files[file].code !== files[file].savedCode && <div role="img" aria-label="Not saved" className="ml-1 size-2 rounded-full bg-amber" />}
              {closeButton(file)}
            </div>
          ))}
          <Button size="icon" aria-label="New file" onClick={onAddFile} className="focus-visible:-outline-offset-2">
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
            <div {...finishRenameAfterClick}>
              {Object.keys(files).map((file, i) => (
                <div
                  key={i}
                  className={`flex h-8 items-center gap-1 rounded-full pl-3 pr-1.5 text-sm cursor-pointer transition-colors ${activeFile === file ? 'bg-line text-snow' : 'text-soft hover:text-snow'}`}
                  onClick={() => setActiveFile(file)}
                >
                  {fileName(file, 'explorer', 'min-w-0 flex-1')}
                  {closeButton(file)}
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <Editor
            height="100%"
            className="scroll-mt-20" // stay clear of the navbar when scrolled to
            path={modelPath(activeFile)} // one undo history per file
            language={getMonacoLanguage(activeLanguage)}
            theme={theme}
            value={files[activeFile]?.code}
            onChange={onChange}
            beforeMount={handleEditorWillMount}
            onMount={handleEditorDidMount}
            loading={<Loader2 aria-label="Loading the editor" className="size-6 animate-spin text-azure" />}
            options={editorOptions}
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
          <span>Ln {currentLine}, Col {currentColumn}</span>
        </div>
      </CardContent>
    </Card>
  );
};

export default CodeEditorBox;
