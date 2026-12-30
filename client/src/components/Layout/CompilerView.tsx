import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { AstNode, CompilerToken, LineSpan, SourceRange } from '@compiler/compile.js';
import { compileToWat } from '@compiler/wasm-wat.js';
import type { CompilerStages } from '../../hooks/useCompilerStages';
import { useEditorLink, type CodeEditor } from '../../hooks/useEditorLink';
import { astRows } from '../../lib/astRows';
import { COLORS, colorLine } from '../../lib/outputColors';
import { contains, linkedLines, mainRow, nodesAround, tokenAt } from '../../lib/sourceLinks';
import TabList from './TabList';
import VirtualRows from './VirtualRows';

const TABS = [
  { id: 'tokens', label: 'Tokens' },
  { id: 'ast', label: 'AST' },
  { id: 'ir', label: 'LLVM IR' },
  { id: 'c', label: 'C' },
  { id: 'wasm', label: 'WebAssembly' },
] as const;
export type CompilerTab = (typeof TABS)[number]['id'];

// Something clicked in the view. item says exactly what, since a statement and
// its expression can cover the same source.
interface Pick {
  range: SourceRange;
  item: unknown;
}

interface PaneProps {
  range: SourceRange | null; // the source everything on screen is linked to
  picked: unknown;
  onPick: (range: SourceRange | null, item: unknown) => void;
  onOpen: (range: SourceRange) => void;
}

const ROW = 'relative flex items-center font-mono text-xs whitespace-pre cursor-pointer';
const LINKED = 'bg-purple-500/20 shadow-[inset_2px_0_0_#a855f7]';
const IDLE = 'hover:bg-white/5';

// Moves from one selectable item to the next, skipping the ones that link to nothing.
function step(count: number, from: number, by: 1 | -1, isUsable: (index: number) => boolean) {
  for (let i = from + by; i >= 0 && i < count; i += by) if (isUsable(i)) return i;
  return from;
}

// --- LLVM IR, C and WebAssembly ----------------------------------------------------------

const LINE_HEIGHT = 20;
const FOLD_LABELS = {
  ir: ['Runtime declarations', 'Runtime library'],
  c: ['Runtime library'],
  wasm: ['Imports', 'Runtime library'],
};
const CODE_LABELS = { ir: 'LLVM IR', c: 'C code', wasm: 'WebAssembly' };

type CodeRow = { fold: number } | { line: number };

interface CodePaneProps extends PaneProps {
  language: keyof typeof CODE_LABELS;
  code: string;
  ast: AstNode;
  ranges: (SourceRange | null)[];
  runtime: LineSpan[];
}

const CodePane = ({ language, code, ast, ranges, runtime, range, picked, onPick, onOpen }: CodePaneProps) => {
  const [openFolds, setOpenFolds] = useState<ReadonlySet<number>>(new Set());
  // A fold has no source, so it cannot be picked. Remember it here until something else is.
  const [activeFold, setActiveFold] = useState<{ fold: number; range: SourceRange | null } | null>(null);
  if (activeFold && activeFold.range !== range) setActiveFold(null);
  const lines = useMemo(() => code.split('\n'), [code]);

  const rows = useMemo(() => {
    const list: CodeRow[] = [];
    for (let line = 0; line < lines.length;) {
      const fold = runtime.findIndex(span => span.start === line);
      if (fold >= 0) {
        list.push({ fold });
        if (!openFolds.has(fold)) {
          line = runtime[fold].end;
          continue;
        }
      }
      list.push({ line: line++ });
    }
    return list;
  }, [lines, runtime, openFolds]);

  const linked = useMemo(() => new Set(range ? linkedLines(ast, ranges, range) : []), [ast, ranges, range]);
  const current = useMemo(() => {
    if (activeFold) return rows.findIndex(row => 'fold' in row && row.fold === activeFold.fold);
    const exact = picked === null ? -1 : rows.findIndex(row => 'line' in row && row.line === picked);
    if (exact >= 0) return exact;
    return mainRow(rows.flatMap((row, i) => ('line' in row && linked.has(row.line) ? [i] : []))) ?? -1;
  }, [rows, linked, picked, activeFold]);

  const choose = (index: number) => {
    const row = rows[index];
    if (!row) return;
    setActiveFold('fold' in row ? { fold: row.fold, range } : null);
    if ('line' in row) onPick(ranges[row.line], row.line);
  };
  const toggle = (fold: number) => setOpenFolds(open => {
    const next = new Set(open);
    if (!next.delete(fold)) next.add(fold);
    return next;
  });

  const onKeyDown = (event: KeyboardEvent) => {
    const row = rows[current];
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      choose(step(rows.length, current, event.key === 'ArrowDown' ? 1 : -1, i => {
        const next = rows[i];
        return 'fold' in next || ranges[next.line] !== null;
      }));
    } else if (row && 'fold' in row && (event.key === 'Enter' || event.key === ' ')) {
      toggle(row.fold);
    } else if (row && 'line' in row && event.key === 'Enter' && ranges[row.line]) {
      onOpen(ranges[row.line]!);
    } else return;
    event.preventDefault();
  };

  const gutter = String(lines.length).length;
  const longest = useMemo(() => Math.max(...lines.map(line => line.length)), [lines]);

  return (
    <VirtualRows
      count={rows.length}
      rowHeight={LINE_HEIGHT}
      minWidth={`${longest + gutter + 6}ch`}
      scrollTo={current < 0 ? null : current}
      scrollKey={activeFold ?? range}
      role="listbox"
      aria-label={CODE_LABELS[language]}
      aria-activedescendant={current >= 0 ? `${language}-${current}` : undefined}
      onKeyDown={onKeyDown}
      className="h-full font-mono text-xs"
    >
      {i => {
        const row = rows[i];
        const shared = { id: `${language}-${i}`, role: 'option', style: { height: LINE_HEIGHT } };
        if ('fold' in row) {
          const { start, end } = runtime[row.fold];
          const isOpen = openFolds.has(row.fold);
          const Icon = isOpen ? ChevronDown : ChevronRight;
          return (
            <div
              key={`fold-${row.fold}`} {...shared} aria-selected={current === i} aria-expanded={isOpen}
              onClick={() => { choose(i); toggle(row.fold); }}
              className={`${ROW} ${IDLE} text-gray-400 bg-[#0f0f17] ${current === i ? 'text-gray-100' : ''}`}
            >
              <Icon className="w-3 h-3 mx-2 shrink-0" />
              {FOLD_LABELS[language][row.fold]} ({end - start} lines)
            </div>
          );
        }
        const isLinked = linked.has(row.line);
        return (
          <div
            key={row.line} {...shared} aria-selected={isLinked} onClick={() => choose(i)}
            className={`${ROW} ${isLinked ? LINKED : ranges[row.line] ? IDLE : 'cursor-default'}`}
          >
            <span className="pl-2 pr-4 text-gray-600 select-none text-right" style={{ width: `calc(${gutter}ch + 1.5rem)` }}>
              {row.line + 1}
            </span>
            {/* One flex item, so copied text stays on one line. */}
            <span>
              {colorLine(language, lines[row.line]).map(([color, text], n) => <span key={n} className={color}>{text}</span>)}
            </span>
          </div>
        );
      }}
    </VirtualRows>
  );
};

// Made only while its tab is open, so typing is not slowed down otherwise.
const WasmPane = ({ source, ...pane }: PaneProps & { source: string; ast: AstNode }) => {
  const result = useMemo(() => compileToWat(source), [source]);
  if (!result) return <p className="p-4 text-sm text-gray-400">This program is too deeply nested to show here.</p>;
  return <CodePane language="wasm" code={result.wat} ranges={result.lines} runtime={result.runtime} {...pane} />;
};

// --- Syntax tree --------------------------------------------------------------

const AST_ROW_HEIGHT = 24;

const AstPane = ({ ast, range, picked, onPick, onOpen }: PaneProps & { ast: AstNode }) => {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const rows = useMemo(() => astRows(ast, collapsed), [ast, collapsed]);

  const linked = useMemo(() => {
    const exact = picked === null ? -1 : rows.findIndex(row => row.key === picked);
    if (exact >= 0) return exact;
    if (!range) return -1;
    // The most specific node that is not inside a collapsed one.
    for (const node of nodesAround(ast, range).reverse()) {
      const index = rows.findIndex(row => row.node === node);
      if (index >= 0) return index;
    }
    return -1;
  }, [ast, rows, range, picked]);

  const choose = (index: number) => onPick(rows[index].range, rows[index].key);
  const toggle = (key: string) => setCollapsed(keys => {
    const next = new Set(keys);
    if (!next.delete(key)) next.add(key);
    return next;
  });

  const onKeyDown = (event: KeyboardEvent) => {
    const row = rows[linked];
    if (event.key === 'ArrowDown') choose(step(rows.length, linked, 1, () => true));
    else if (event.key === 'ArrowUp') choose(step(rows.length, Math.max(linked, 0), -1, () => true));
    else if (!row) return;
    else if (event.key === 'ArrowRight') {
      if (row.hasChildren && !row.open) toggle(row.key);
      else if (row.hasChildren) choose(linked + 1);
    } else if (event.key === 'ArrowLeft') {
      if (row.hasChildren && row.open) toggle(row.key);
      else if (row.parent >= 0) choose(row.parent);
    } else if (event.key === 'Enter' && row.range) onOpen(row.range);
    else return;
    event.preventDefault();
  };

  return (
    <VirtualRows
      count={rows.length}
      rowHeight={AST_ROW_HEIGHT}
      scrollTo={linked < 0 ? null : linked}
      scrollKey={range}
      role="tree"
      aria-label="Syntax tree"
      aria-activedescendant={linked >= 0 ? `ast-${linked}` : undefined}
      onKeyDown={onKeyDown}
      className="h-full"
    >
      {i => {
        const row = rows[i];
        const Icon = row.open ? ChevronDown : ChevronRight;
        return (
          <div
            key={row.key} id={`ast-${i}`} role="treeitem"
            aria-level={row.depth + 1} aria-selected={i === linked} aria-expanded={row.hasChildren ? row.open : undefined}
            onClick={() => choose(i)}
            className={`${ROW} pr-3 ${i === linked ? LINKED : IDLE}`}
            style={{ height: AST_ROW_HEIGHT, paddingLeft: 8 + row.depth * 14 }}
          >
            {row.hasChildren ? (
              <span
                className="p-1 -m-1 mr-0 text-gray-500 hover:text-gray-200"
                onClick={event => { event.stopPropagation(); toggle(row.key); }}
              >
                <Icon className="w-3 h-3" />
              </span>
            ) : <span className="w-4" />}
            <span>
              {row.role && <span className="text-gray-500">{row.role}: </span>}
              <span className={row.node ? COLORS.keyword : COLORS.dim}>{row.name}</span>
              {row.detail && (
                <span className={row.tone === 'operator' ? COLORS.label : COLORS[row.tone ?? 'name']}> {row.detail}</span>
              )}
            </span>
          </div>
        );
      }}
    </VirtualRows>
  );
};

// --- Tokens -------------------------------------------------------------------

const TOKEN_ROW_HEIGHT = 42;
const GUTTER = 40;
const SCROLLBAR = 16;
const CHIP_GAP = 4;

const KEYWORDS = new Set([
  'START', 'END', 'LET', 'PRINT', 'INPUT', 'IF', 'ELSE', 'WHILE', 'FOR', 'BREAK', 'CONTINUE', 'FUN', 'ARG', 'RETURN',
]);

function tokenColor(type: string) {
  if (type === 'NUMBER' || type === 'BOOLEAN') return COLORS.number;
  if (type === 'STRING') return COLORS.string;
  if (type === 'IDENT') return COLORS.name;
  if (type === 'ERROR') return 'text-red-400';
  if (type === 'NEWLINE') return COLORS.dim;
  return KEYWORDS.has(type) ? COLORS.keyword : COLORS.label;
}

function tokenText({ type, text }: CompilerToken) {
  if (type === 'NEWLINE') return text === ';' ? ';' : '↵';
  return type === 'STRING' ? `"${text}"` : text;
}

// Chips get a width worked out from their text, so rows can wrap without measuring thousands of them.
function chipWidth(token: CompilerToken) {
  const text = tokenText(token);
  const wide = text.match(/[^\x20-\x7e]/g)?.length ?? 0; // e.g. Hindi or emoji in a string
  return Math.ceil(Math.max((text.length + wide) * 7.4, token.type.length * 6.2)) + 14;
}

// One row per source line, or more when its tokens do not fit.
function tokenRows(tokens: CompilerToken[], width: number): number[][] {
  const rows: number[][] = [];
  let used = 0;
  tokens.forEach((token, i) => {
    const needed = chipWidth(token) + CHIP_GAP;
    const isSameLine = i > 0 && tokens[i - 1].line === token.line;
    if (isSameLine && used + needed <= width) {
      rows.at(-1)!.push(i);
      used += needed;
    } else {
      rows.push([i]);
      used = needed;
    }
  });
  return rows;
}

function useWidth() {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current!);
    setWidth(box.current!.clientWidth);
    return () => observer.disconnect();
  }, []);
  return [box, width] as const;
}

const TokenPane = ({ tokens, range, picked, onPick, onOpen }: PaneProps & { tokens: CompilerToken[] }) => {
  const [box, width] = useWidth();
  const rows = useMemo(() => tokenRows(tokens, width - GUTTER - SCROLLBAR), [tokens, width]);

  const linked = useMemo(
    () => new Set(range ? tokens.flatMap((token, i) => (contains(range, token.range) ? [i] : [])) : []),
    [tokens, range],
  );
  const first = linked.size > 0 ? Math.min(...linked) : -1;
  const current = typeof picked === 'number' && linked.has(picked) ? picked : first;
  const rowOf = (token: number) => rows.findIndex(row => token <= row.at(-1)!);

  const choose = (index: number) => {
    if (tokens[index]) onPick(tokens[index].range, index);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const row = current < 0 ? -1 : rowOf(current);
    const column = current < 0 ? 0 : rows[row].indexOf(current);
    const vertical = (next?: number[]) => next && choose(next[Math.min(column, next.length - 1)]);
    if (event.key === 'ArrowRight') choose(current + 1);
    else if (event.key === 'ArrowLeft') choose(current - 1);
    else if (event.key === 'ArrowDown') vertical(rows[row + 1]);
    else if (event.key === 'ArrowUp') vertical(rows[row - 1]);
    else if (event.key === 'Enter' && current >= 0) onOpen(tokens[current].range);
    else return;
    event.preventDefault();
  };

  return (
    <div ref={box} className="h-full">
      {width > 0 && <VirtualRows
        count={rows.length}
        rowHeight={TOKEN_ROW_HEIGHT}
        scrollTo={current < 0 ? null : rowOf(current)}
        scrollKey={range}
        role="listbox"
        aria-label="Tokens"
        aria-orientation="horizontal"
        aria-activedescendant={current >= 0 ? `token-${current}` : undefined}
        onKeyDown={onKeyDown}
        className="h-full"
      >
        {i => {
          const { line } = tokens[rows[i][0]];
          const isContinued = i > 0 && tokens[rows[i - 1][0]].line === line;
          return (
            <div key={i} role="presentation" className="flex items-center" style={{ height: TOKEN_ROW_HEIGHT, gap: CHIP_GAP }}>
              <span className="pr-3 text-right text-xs font-mono text-gray-600 select-none shrink-0" style={{ width: GUTTER - CHIP_GAP }}>
                {isContinued ? '' : line}
              </span>
              {rows[i].map(n => (
                <div
                  key={n} id={`token-${n}`} role="option" aria-selected={linked.has(n)} onClick={() => choose(n)}
                  className={`shrink-0 py-0.5 rounded border font-mono cursor-pointer text-center whitespace-pre ${linked.has(n) ? 'bg-purple-500/25 border-purple-500' : 'bg-[#0f0f17] border-[#1a1a24] hover:border-[#3a3a4a]'}`}
                  style={{ width: chipWidth(tokens[n]), maxWidth: width - GUTTER - SCROLLBAR }}
                >
                  <div className={`px-1 text-xs truncate ${tokenColor(tokens[n].type)}`}>{tokenText(tokens[n])}</div>
                  <div className="text-[10px] leading-3 text-gray-400">{tokens[n].type}</div>
                </div>
              ))}
            </div>
          );
        }}
      </VirtualRows>}
    </div>
  );
};

// --- The view -------------------------------------------------------------------

interface CompilerViewProps {
  stages: CompilerStages;
  editor: CodeEditor | null;
  tab: CompilerTab;
  onTabChange: (tab: CompilerTab) => void;
}

const CompilerView = ({ stages, editor, tab, onTabChange }: CompilerViewProps) => {
  const { latest, isPending } = stages;
  const [pick, setPick] = useState<Pick | null>(null);
  const clearPick = useCallback(() => setPick(null), []);
  const { cursor, mark, goTo } = useEditorLink(editor, clearPick);

  // Positions in an older version of the program no longer match the editor.
  const shown = tab === 'tokens' ? latest : tab === 'ast' ? stages.parsed : stages.built;
  const isStale = shown !== latest;

  // While someone types, the cursor is ahead of the compiler. Keep the last link until it catches up.
  const [settled, setSettled] = useState<SourceRange | null>(null);
  const underCursor = useMemo(() => (latest && cursor ? tokenAt(latest.tokens, cursor)?.range ?? null : null), [latest, cursor]);
  const range = isPending ? settled : pick?.range ?? underCursor;
  if (range !== settled) setSettled(range);

  useEffect(() => (pick ? mark(pick.range) : undefined), [pick, mark]);

  const pane: PaneProps = {
    range: isStale ? null : range,
    picked: pick?.item ?? null,
    onPick: (target, item) => {
      if (!isStale && !isPending) setPick(target && { range: target, item });
    },
    onOpen: target => {
      if (!isStale && !isPending) goTo(target);
    },
  };

  const problem = latest?.diagnostics[0];

  return (
    <div className="h-full flex flex-col rounded-xl border border-[#1a1a24] bg-[#0a0a0f] overflow-hidden">
      <TabList
        label="Compiler stages" tabs={TABS} active={tab} controls="compiler-stage"
        onChange={next => {
          onTabChange(next);
          setPick(current => current && { ...current, item: null });
        }}
        className="overflow-x-auto overflow-y-hidden [scrollbar-width:none] border-b border-[#1a1a24] bg-[#0f0f17] px-2"
        tabClassName={active => `shrink-0 px-2 xl:px-3 py-2.5 text-xs font-medium border-b-2 ${active ? 'border-purple-500 text-gray-100' : 'border-transparent text-gray-400 hover:text-gray-200'}`}
      />
      {shown && isStale && (
        <p role="status" className="px-3 py-1.5 text-xs text-amber-300 border-b border-[#1a1a24]">
          From the last version that compiled.
        </p>
      )}
      <div
        id="compiler-stage" role="tabpanel" aria-labelledby={`compiler-stage-${tab}`}
        className={`flex-1 min-h-0 ${shown && isStale ? 'opacity-60' : ''}`}
      >
        {shown && tab === 'tokens' && <TokenPane tokens={shown.tokens} {...pane} />}
        {shown && tab === 'ast' && <AstPane ast={shown.ast!} {...pane} />}
        {shown && tab === 'ir' && (
          <CodePane key="ir" language="ir" code={shown.ir!} ast={shown.ast!} ranges={shown.irLines!} runtime={shown.irRuntime!} {...pane} />
        )}
        {shown && tab === 'c' && (
          <CodePane key="c" language="c" code={shown.c!} ast={shown.ast!} ranges={shown.cLines!} runtime={shown.cRuntime!} {...pane} />
        )}
        {shown && tab === 'wasm' && <WasmPane source={shown.source} ast={shown.ast!} {...pane} />}
        {!shown && problem && (
          <p className="p-4 text-sm text-gray-400">
            Nothing to show until the program compiles.
            <span className="block mt-1 text-red-400">Line {problem.line}: {problem.message}</span>
          </p>
        )}
      </div>
    </div>
  );
};

export default CompilerView;
