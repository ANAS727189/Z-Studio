import React, { useState, useCallback, useEffect, useMemo, useRef, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import Editor from "@monaco-editor/react";
import type { BeforeMount, OnMount } from "@monaco-editor/react";
import { registerZmmLanguage } from '../../lib/zmmLanguage';
import { goTo, useProblems, type CodeLocation, type EditorInstance } from '../../hooks/useProblems';
import type { Diagnostic } from '@compiler/compile.js';
import type { WorkspaceFile } from '../../utils/workspace';
import { Card, CardContent, CardHeader } from "../ui/card";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import type { editor as MonacoEditor } from 'monaco-editor';
import { 
  Code2, 
  Loader2, 
  Maximize2, 
  Minimize2,
  FileText,
  FolderOpen,
  Zap,
  Activity,
  CheckCircle2,
  AlertCircle,
  X
} from "lucide-react";
import {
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

  const languageLabels = useMemo(() => ({
    'cpp': 'C++',
    'c': 'C',
    'zmm': 'Z--',
    'java': 'Java',
    'python': 'Python',
    'javascript': 'JavaScript',
    'rust': 'Rust',
    'go': 'Go'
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
        className={`bg-transparent border-none outline-none text-gray-200 ${className}`}
      />
    ) : (
      <button
        type="button"
        aria-current={activeFile === file || undefined}
        title="Double-click or press F2 to rename"
        onDoubleClick={() => setRename({ file, value: file, place })}
        onKeyDown={event => event.key === 'F2' && setRename({ file, value: file, place })}
        className={`text-left text-gray-200 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-purple-400 ${className}`}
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
    glyphMargin: true,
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
    padding: { top: 20, bottom: 56 } /* clears the status bar */,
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
    fontLigatures: true,
    fontFamily: 'JetBrains Mono, Fira Code, SF Mono, Monaco, Inconsolata, "Roboto Mono", source-code-pro, Menlo, Monaco, Consolas, "Courier New", monospace',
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

  return (
    <Card className={`h-full bg-[#0a0a0f] border-[#1a1a24] shadow-2xl overflow-hidden transition-all duration-200 ${isFullscreen ? 'fixed inset-0 z-50' : ''}`}>
      <CardHeader className="bg-gradient-to-r from-[#0f0f17] to-[#1a1a24] border-b border-[#1a1a24] pb-0">
        <div className="flex items-center justify-between py-2">
          <div className="flex items-center space-x-1 sm:space-x-3">
            <div className="flex items-center space-x-1 sm:space-x-2">
              <Code2 className="w-4 h-4 sm:w-5 sm:h-5 text-purple-400" />
              <h3 className="text-sm sm:text-lg font-semibold text-gray-100 tracking-tight">Z Studio Editor</h3>
            </div>
            <div className="flex items-center space-x-1 sm:flex">
              <div className="w-3 h-3 rounded-full bg-red-400 hover:bg-red-300 cursor-pointer transition-colors"></div>
              <div className="w-3 h-3 rounded-full bg-yellow-400 hover:bg-yellow-300 cursor-pointer transition-colors"></div>
              <div className="w-3 h-3 rounded-full bg-green-400 hover:bg-green-300 cursor-pointer transition-colors"></div>
            </div>
          </div>
          <div className="flex items-center space-x-2 sm:space-x-3">
            <Badge variant="outline" className="bg-purple-900/20 text-purple-400 border-purple-400/30 font-mono text-xs sm:text-sm px-2 sm:px-3 py-1">
              <span className="sm:hidden">{activeLanguage.toUpperCase()}</span>
              <span className="hidden sm:inline">{languageLabels[activeLanguage as keyof typeof languageLabels] || activeLanguage.toUpperCase()}</span>
            </Badge>
            <div className="flex items-center space-x-1 sm:flex">
              <Activity className="w-4 h-4 text-green-400" />
              <span className="text-xs text-green-400">Ready</span>
            </div>
            {!instance && (
              <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 text-purple-400 animate-spin" />
            )}
          </div>
        </div>
        <div className="flex min-w-0 items-center justify-between border-b border-[#1a1a24] pb-0">
          <div ref={tabsRef} role="group" aria-label="Files" {...finishRenameAfterClick} className="flex min-w-0 items-center overflow-x-auto">
            {/* Keyed by position, so that a renamed tab keeps its elements and the focus. */}
            {Object.keys(files).map((file, i) => (
              <div
                key={i}
                data-active={activeFile === file || undefined}
                className={`flex shrink-0 items-center px-2 sm:px-4 py-2 rounded-t-lg cursor-pointer ${activeFile === file ? 'bg-[#1a1a24] border-b-2 border-purple-500' : 'bg-[#0f0f17] hover:bg-[#141421]'}`}
                onClick={() => setActiveFile(file)}
              >
                <FileText className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 mr-1 sm:mr-2" />
                {fileName(file, 'tab', 'text-xs sm:text-sm')}
                {activeFile === file && files[file].code !== files[file].savedCode && <div role="img" aria-label="Not saved" className="w-2 h-2 bg-purple-400 rounded-full ml-1 sm:ml-2"></div>}
                <button
                  type="button"
                  aria-label={`Close ${file}`}
                  onClick={event => handleClose(event, file)}
                  className="text-gray-400 hover:text-red-400 ml-1 sm:ml-2 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-purple-400"
                >
                  <X className="w-3 h-3 sm:w-4 sm:h-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              aria-label="New file"
              className="flex items-center px-2 sm:px-4 py-2 text-gray-500 hover:text-gray-300 cursor-pointer transition-colors rounded-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-purple-400"
              onClick={onAddFile}
            >
              <span className="text-2xl">+</span>
            </button>
          </div>
          <div className="flex items-center space-x-1">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setShowExplorer(!showExplorer)}
              aria-expanded={showExplorer}
              className={`h-6 sm:h-8 px-2 sm:px-3 text-xs cursor-pointer hover:bg-[#1a1a24] transition-colors ${showExplorer ? 'text-purple-400 bg-[#1a1a24]' : 'text-gray-400 hover:text-gray-200'} hidden sm:flex`}
            >
              <FolderOpen className="w-3 h-3 mr-1" />
              Explorer
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setIsFullscreen(!isFullscreen)}
              aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}
              className="h-6 sm:h-8 px-2 sm:px-3 text-xs text-gray-400 cursor-pointer hover:text-gray-200 hover:bg-[#1a1a24] transition-colors"
            >
              {isFullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0 h-full relative">
        <div className="flex h-full">
          {showExplorer && (
            <div className="w-64 bg-[#0f0f17] border-r border-[#1a1a24] p-4 hidden sm:block">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-sm font-medium text-gray-200">Explorer</h4>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setShowExplorer(false)}
                  aria-label="Close explorer"
                  className="h-6 w-6 p-0 text-gray-400 hover:text-gray-200"
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>
              <div className="space-y-2" {...finishRenameAfterClick}>
                <div className="flex items-center space-x-2 p-2 rounded hover:bg-[#1a1a24] cursor-pointer">
                  <FolderOpen className="w-4 h-4 text-blue-400" />
                  <span className="text-sm text-gray-300">src</span>
                </div>
                {Object.keys(files).map((file, i) => (
                  <div
                    key={i}
                    className={`flex items-center space-x-2 p-2 pl-6 rounded ${activeFile === file ? 'bg-[#1a1a24] border-l-2 border-purple-500' : 'hover:bg-[#1a1a24]'} cursor-pointer`}
                    onClick={() => setActiveFile(file)}
                  >
                    <FileText className="w-4 h-4 text-purple-400" />
                    {fileName(file, 'explorer', 'text-sm flex-1')}
                    <button
                      type="button"
                      aria-label={`Close ${file}`}
                      onClick={event => handleClose(event, file)}
                      className="text-gray-400 hover:text-red-400 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-purple-400"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-hidden">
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
                loading={
                  <div className="flex items-center justify-center h-full bg-[#0a0a0f]">
                    <div className="text-center">
                      <Loader2 className="w-8 h-8 text-purple-400 animate-spin mx-auto mb-4" />
                      <p className="text-gray-400 text-sm">Loading Z Studio Editor...</p>
                      <div className="flex items-center justify-center space-x-2 mt-2">
                        <Zap className="w-4 h-4 text-cyan-400" />
                        <span className="text-xs text-gray-500">Powered by Z Studio</span>
                      </div>
                    </div>
                  </div>
                }
                options={editorOptions}
              />
            </div>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 bg-[#0f0f17] border-t border-[#1a1a24] px-2 sm:px-4 py-2 z-10">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center space-x-2 sm:space-x-6">
              {problems.length > 0 ? (
                <button
                  type="button"
                  onClick={goToNextProblem}
                  title="Go to next problem (F8)"
                  className="flex items-center space-x-1 sm:space-x-2 whitespace-nowrap cursor-pointer rounded-sm text-red-400 hover:text-red-300 focus-visible:outline-2 focus-visible:outline-purple-400"
                >
                  <AlertCircle className="w-3 h-3" />
                  <span>{problems.length} {problems.length === 1 ? 'problem' : 'problems'}</span>
                </button>
              ) : (
                <div className="flex items-center space-x-1 sm:space-x-2">
                  <CheckCircle2 className="w-3 h-3 text-green-400" />
                  <span className="text-gray-400">Ready</span>
                </div>
              )}
              <div className="flex items-center space-x-2 sm:space-x-4">
                <span className="text-gray-400">Ln {currentLine}, Col {currentColumn}</span>
                <span className="text-gray-400 hidden sm:inline">UTF-8</span>
                <span className="text-purple-400 font-medium">{getMonacoLanguage(activeLanguage).toUpperCase()}</span>
              </div>
            </div>
            <div className="flex items-center space-x-2 sm:space-x-6">
              <div className="hidden sm:flex items-center sm:space-x-4">
                <span className="text-gray-400">Spaces: 2</span>
                <span className="text-gray-400">Tab Size: 2</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                <span className="text-green-400">Z Studio</span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default CodeEditorBox;