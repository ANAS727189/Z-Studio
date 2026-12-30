import type { AstNode, SourceRange } from '@compiler/compile.js';

// Turns the syntax tree into the lines of an outline.

export interface AstRow {
  key: string;
  depth: number;
  role?: string; // what the node is to its parent, e.g. "condition"
  name: string;
  detail?: string;
  tone?: 'number' | 'string' | 'operator';
  node?: AstNode; // missing on the "then", "else" and "body" headings
  range: SourceRange | null;
  parent: number; // row index, -1 for the root
  hasChildren: boolean;
  open: boolean;
}

interface Child {
  role?: string;
  node?: AstNode;
  block?: AstNode[];
}

type Description = Pick<AstRow, 'name' | 'detail' | 'tone'> & { children?: Child[] };

function describe(node: AstNode): Description {
  const field = <T,>(name: string) => node[name] as T;
  const one = (name: string, role?: string): Child[] => (node[name] ? [{ role, node: field<AstNode>(name) }] : []);
  const all = (name: string): Child[] => field<AstNode[]>(name).map(child => ({ node: child }));
  const block = (name: string, role: string): Child[] => (node[name] ? [{ role, block: field<AstNode[]>(name) }] : []);
  const name = field<string>('name');
  const op = field<{ tokenText: string } | null>('op')?.tokenText;

  switch (node.kind) {
    case 'ProgramNode': return { name: 'Program', children: all('statements') };
    case 'LetNode': return { name: 'Let', detail: name, children: one('expr') };
    case 'AssignmentNode': return { name: 'Assign', detail: name, children: one('expr') };
    case 'ArrayAssignmentNode':
      return { name: 'Assign', detail: `${name}[ ]${op ? ` ${op}=` : ''}`, children: [...one('index', 'index'), ...one('expr', 'value')] };
    case 'ArrayLiteralNode': return { name: 'Array', children: all('elements') };
    case 'ArrayAccessNode': return { name: 'Element', detail: `${name}[ ]`, children: one('index', 'index') };
    case 'PrintNode': return { name: 'Print', children: one('expr') };
    case 'InputNode': return { name: 'Input', detail: name };
    case 'IfNode':
      return { name: 'If', children: [...one('condition', 'condition'), ...block('then_block', 'then'), ...block('else_block', 'else')] };
    case 'WhileNode': return { name: 'While', children: [...one('condition', 'condition'), ...block('body', 'body')] };
    case 'ForNode':
      return { name: 'For', children: [...one('init', 'init'), ...one('condition', 'condition'), ...one('increment', 'step'), ...block('body', 'body')] };
    case 'BreakNode': return { name: 'Break' };
    case 'ContinueNode': return { name: 'Continue' };
    case 'FunctionNode':
      return { name: 'Function', detail: `${name}(${field<string[]>('params').join(', ')})`, children: all('body') };
    case 'CallNode': return { name: 'Call', detail: name, children: all('args') };
    case 'ReturnNode': return { name: 'Return', children: one('expr') };
    case 'BinOpNode': return { name: 'BinOp', detail: op, tone: 'operator', children: [...one('left'), ...one('right')] };
    case 'UnaryOpNode': return { name: 'UnaryOp', detail: op, tone: 'operator', children: one('expr') };
    case 'PrefixOpNode': return { name: 'Prefix', detail: op, tone: 'operator', children: one('expr') };
    case 'PostfixOpNode': return { name: 'Postfix', detail: op, tone: 'operator', children: one('expr') };
    case 'NumberNode': return { name: 'Number', detail: String(node.value), tone: 'number' };
    case 'BooleanNode': return { name: 'Boolean', detail: String(node.value), tone: 'number' };
    case 'StringNode': return { name: 'String', detail: `"${node.value}"`, tone: 'string' };
    case 'VarNode': return { name: 'Variable', detail: name };
    case 'ExpressionStatementNode': return { name: 'Expression', children: one('expr') };
    default: return { name: node.kind };
  }
}

function blockRange(block: AstNode[]): SourceRange | null {
  const first = block[0]?.range;
  const last = block.at(-1)?.range;
  return first && last ? { ...first, endLine: last.endLine, endColumn: last.endColumn } : null;
}

export function astRows(ast: AstNode, collapsed: ReadonlySet<string>): AstRow[] {
  const rows: AstRow[] = [];

  const add = ({ role, node, block }: Child, depth: number, parent: number, siblings: Map<string, number>, path: string) => {
    const { children = [], ...text }: Description = node
      ? describe(node)
      : { name: role!, children: block!.map(child => ({ node: child })) };
    // Built from labels, not positions, so a collapsed function stays collapsed when code is added above it.
    const label = `${role ?? ''}:${text.name} ${text.detail ?? ''}`;
    const nth = siblings.get(label) ?? 0;
    siblings.set(label, nth + 1);
    const key = `${path}/${label}#${nth}`;
    const open = !collapsed.has(key);
    const index = rows.length;
    rows.push({
      ...text, key, depth, node, parent, open,
      role: node && role,
      range: (node ? node.range : blockRange(block!)) ?? null,
      hasChildren: children.length > 0,
    });
    if (!open) return;
    const names = new Map<string, number>();
    for (const child of children) add(child, depth + 1, index, names, key);
  };

  add({ node: ast }, 0, -1, new Map(), '');
  return rows;
}
