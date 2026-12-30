import { useCallback, useEffect, useState } from 'react';
import type { SourceRange } from '@compiler/compile.js';
import type { editor as MonacoEditor } from 'monaco-editor';
import type { Position } from '../lib/sourceLinks';

export type CodeEditor = MonacoEditor.IStandaloneCodeEditor;

const CONTENT_FLUSH = 1; // monaco.editor.CursorChangeReason.ContentFlush

function currentPosition(editor: CodeEditor | null): Position | null {
  const position = editor?.getPosition();
  // The cursor starts at the top. Until it moves, nobody has pointed at anything.
  if (!position || (position.lineNumber === 1 && position.column === 1)) return null;
  return { line: position.lineNumber, column: position.column };
}

// Follows the editor's cursor, and marks ranges in the editor without moving that cursor
// or taking focus. That is what keeps editor -> view -> editor from going round in circles.
export function useEditorLink(editor: CodeEditor | null, onUserMoved: () => void) {
  const [cursor, setCursor] = useState(() => currentPosition(editor));

  useEffect(() => {
    if (!editor) return;
    const listeners = [
      editor.onDidChangeCursorPosition(({ position, reason }) => {
        setCursor(reason === CONTENT_FLUSH ? null : { line: position.lineNumber, column: position.column });
        onUserMoved();
      }),
      editor.onDidChangeModel(() => setCursor(null)), // another file
      editor.onDidChangeModelContent(onUserMoved),
      editor.onMouseDown(onUserMoved), // clicking where the cursor already is does not move it
    ];
    return () => listeners.forEach(listener => listener.dispose());
  }, [editor, onUserMoved]);

  const mark = useCallback((range: SourceRange) => {
    if (!editor) return () => {};
    const { line: startLineNumber, column: startColumn, endLine: endLineNumber, endColumn } = range;
    const target = { startLineNumber, startColumn, endLineNumber, endColumn };
    const marks = editor.createDecorationsCollection([{ range: target, options: { className: 'linked-source' } }]);
    if (endLineNumber - startLineNumber > 10) editor.revealLineInCenterIfOutsideViewport(startLineNumber);
    else editor.revealRangeInCenterIfOutsideViewport(target);
    return () => marks.clear();
  }, [editor]);

  const goTo = useCallback((range: SourceRange) => {
    editor?.setPosition({ lineNumber: range.line, column: range.column });
    editor?.focus();
  }, [editor]);

  return { cursor, mark, goTo };
}
