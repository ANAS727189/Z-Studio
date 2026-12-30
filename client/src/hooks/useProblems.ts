import { useCallback, useEffect, useState } from 'react';
import type { Monaco } from '@monaco-editor/react';
import type { editor as MonacoEditor } from 'monaco-editor';
import type { Diagnostic } from '@compiler/compile.js';

export interface EditorInstance {
  editor: MonacoEditor.IStandaloneCodeEditor;
  monaco: Monaco;
}

export interface CodeLocation {
  line: number;
  column?: number; // the start of the code on the line when left out
}

const OWNER = 'z--';
const TYPING_PAUSE_MS = 600;

export function goTo({ editor }: EditorInstance, { line, column }: CodeLocation) {
  const model = editor.getModel();
  if (!model) return;
  const lineNumber = Math.min(line, model.getLineCount());
  editor.setPosition({
    lineNumber,
    column: column ?? (model.getLineFirstNonWhitespaceColumn(lineNumber) || 1),
  });
  editor.revealLineInCenterIfOutsideViewport(lineNumber);
  editor.focus();
  editor.getContainerDomNode().scrollIntoView({ block: 'nearest' }); // on phones it can be off screen
}

// Underlines diagnostics in the editor. Returns the ones on show and a function that visits them in turn.
export function useProblems(instance: EditorInstance | null, diagnostics: Diagnostic[]) {
  const [problems, setProblems] = useState<Diagnostic[]>([]);

  // Each file has its own model, which would otherwise keep its marks until it is opened again.
  useEffect(() => {
    if (!instance) return;
    const { editor, monaco } = instance;
    const listener = editor.onDidChangeModel(() => monaco.editor.removeAllMarkers(OWNER));
    return () => listener.dispose();
  }, [instance]);

  useEffect(() => {
    const model = instance?.editor.getModel();
    if (!instance || !model) return;
    const { editor, monaco } = instance;

    const show = (list: Diagnostic[]) => {
      monaco.editor.setModelMarkers(model, OWNER, list.map(d => ({
        severity: monaco.MarkerSeverity.Error,
        message: d.message,
        startLineNumber: d.line,
        startColumn: d.startColumn,
        endLineNumber: d.line,
        endColumn: d.endColumn,
      })));
      setProblems(list);
    };

    // A new error on the line being typed is probably just unfinished code, so give it a moment.
    const currentLine = editor.getPosition()?.lineNumber;
    const alreadyMarked = monaco.editor
      .getModelMarkers({ owner: OWNER, resource: model.uri })
      .some((marker: MonacoEditor.IMarker) => marker.startLineNumber === currentLine);
    const ready = alreadyMarked ? diagnostics : diagnostics.filter(d => d.line !== currentLine);
    // One syntax error hides every other kind, so keep the marks on other lines until it proves real.
    if (ready.length > 0 || diagnostics.length === 0) show(ready);
    if (ready.length === diagnostics.length) return;

    const timer = setTimeout(() => show(diagnostics), TYPING_PAUSE_MS);
    const typing = model.onDidChangeContent(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      typing.dispose();
    };
  }, [instance, diagnostics]);

  const goToNextProblem = useCallback(() => {
    if (!instance || problems.length === 0) return;
    const at = instance.editor.getPosition();
    // The last one here, since two problems can share a place.
    const current = problems
      .map(p => p.line === at?.lineNumber && p.startColumn === at?.column)
      .lastIndexOf(true);
    const { line, startColumn } = problems[(current + 1) % problems.length];
    goTo(instance, { line, column: startColumn });
    instance.editor.trigger(OWNER, 'editor.action.showHover', null); // touch screens can't hover
  }, [instance, problems]);

  return { problems, goToNextProblem };
}
