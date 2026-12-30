import {
  ASTNode, ProgramNode, AssignmentNode, ArrayAssignmentNode, LetNode, ArrayLiteralNode, ArrayAccessNode,
  PrintNode, InputNode, IfNode, WhileNode, ForNode, BreakNode, ContinueNode, FunctionNode, CallNode,
  PrefixOpNode, PostfixOpNode, ReturnNode, BinOpNode, UnaryOpNode, NumberNode, StringNode, BooleanNode,
  VarNode, ExpressionStatementNode
} from './ast.js';
import { closest } from './suggest.js';
import { TokenType } from './token.js';

// Types are { kind: 'double' }, { kind: 'string' } or { kind: 'array', size, elem }.
export const NUMBER = { kind: 'double' };
export const STRING = { kind: 'string' };

const DESCRIBE = { double: 'a number', string: 'a string', array: 'an array' };
const describe = type => DESCRIBE[type.kind];

// Words that start a statement and read as a variable when misspelled.
const STATEMENT_WORDS = ['print', 'input', 'let', 'return', 'break', 'continue'];

const COMPARISONS = new Set([
  TokenType.EQEQ, TokenType.NOTEQ, TokenType.LT, TokenType.GT, TokenType.LTEQ, TokenType.GTEQ
]);

function walk(node, visit) {
  if (Array.isArray(node)) {
    node.forEach(child => walk(child, visit));
  } else if (node instanceof ASTNode) {
    visit(node);
    Object.values(node).forEach(child => walk(child, visit));
  }
}

/**
 * Works out what every name refers to and what type everything has, and rejects
 * programs that cannot be compiled. Both code generators read its results:
 *
 *   globals    Map of name -> variable
 *   functions  Map of name -> { name, node, params, locals, returnType }
 *   types      Map of expression node -> type
 *   errors     messages, in source order
 */
export class Analyzer {
  constructor() {
    this.globals = new Map();
    this.functions = new Map();
    this.types = new Map();
    this.problems = [];
    this.loc = { line: 1, column: 1 };
  }

  get diagnostics() {
    return [...this.problems].sort((a, b) => a.line - b.line || a.column - b.column);
  }

  get errors() {
    return this.diagnostics.map(p => `Error at line ${p.line}, column ${p.column}: ${p.message}`);
  }

  analyze(program) {
    if (!(program instanceof ProgramNode)) throw new Error('Expected a program');
    const definitions = program.statements.filter(s => s instanceof FunctionNode);
    this.main = program.statements.filter(s => !(s instanceof FunctionNode));

    walk(this.main, node => {
      if (node.name && this.declares(node)) this.declare(this.globals, node.name, null, node.range);
    });
    for (const node of definitions) this.declareFunction(node);

    this.inferTypes();
    this.checkBlock(this.main, { fn: null, loops: 0 });
    for (const fn of this.functions.values()) this.checkBlock(fn.node.body, { fn, loops: 0 });
    return this;
  }

  // --- Names -------------------------------------------------------------

  declares(node) {
    return node instanceof LetNode || node instanceof AssignmentNode || node instanceof InputNode;
  }

  // range is where the variable first gets its name.
  declare(scope, name, fn, range) {
    if (!scope.has(name)) scope.set(name, { name, fn, type: null, range });
  }

  declareFunction(node) {
    this.loc = node.loc || this.loc;
    if (this.functions.has(node.name)) {
      this.report(`Function ${node.name} is already defined`);
      return;
    }
    const fn = { name: node.name, node, params: [], locals: new Map(), returnType: null };
    this.functions.set(node.name, fn);
    for (const [i, name] of node.params.entries()) {
      if (fn.locals.has(name)) this.report(`Function ${node.name} has more than one parameter ${name}`);
      this.declare(fn.locals, name, node.name, node.parts.params[i]);
      fn.params.push(fn.locals.get(name));
    }
    // let and loop counters are always local. Any other assignment reaches for a global first.
    walk(node.body, child => {
      if (child instanceof LetNode) this.declare(fn.locals, child.name, node.name, child.range);
      if (child instanceof ForNode) this.declare(fn.locals, child.init.name, node.name, child.init.range);
    });
    walk(node.body, child => {
      if (child.name && this.declares(child) && !this.globals.has(child.name)) {
        this.declare(fn.locals, child.name, node.name, child.range);
      }
    });
  }

  lookup(name, fn) {
    return fn?.locals.get(name) || this.globals.get(name) || null;
  }

  reportUndefinedVariable(name, fn, words = []) {
    if (this.functions.has(name)) {
      this.report(`${name} is a function. To call it, write ${name}(...)`);
      return;
    }
    const names = [...(fn?.locals.keys() ?? []), ...this.globals.keys(), ...words];
    this.reportUndefined('variable', name, names);
  }

  reportUndefined(what, name, names) {
    const match = closest(name, names);
    this.report(`Undefined ${what}: ${name}${match ? `. Did you mean ${match}?` : ''}`);
  }

  // --- Type inference ------------------------------------------------------

  // The first type a variable, parameter or function gets is the one it keeps.
  // Repeats until nothing new is learned, because types flow through calls.
  inferTypes() {
    const refine = (target, type) => {
      if (!target || !type) return;
      const key = 'returnType' in target ? 'returnType' : 'type';
      const current = target[key];
      if (!current) {
        target[key] = type;
        this.changed = true;
      } else if (current.kind === 'array' && !current.elem && type.elem) {
        target[key] = { ...current, elem: type.elem };
        this.changed = true;
      }
    };
    const pass = (nodes, fn) => walk(nodes, node => {
      if ((node instanceof LetNode && node.expr) || node instanceof AssignmentNode) {
        refine(this.lookup(node.name, fn), this.infer(node.expr, fn));
      } else if (node instanceof CallNode) {
        const callee = this.functions.get(node.name);
        node.args.forEach((arg, i) => {
          const type = this.infer(arg, fn);
          if (type?.kind !== 'array') refine(callee?.params[i], type); // checkCall rejects arrays
        });
      } else if (node instanceof ReturnNode && fn && node.expr) {
        refine(fn, this.infer(node.expr, fn));
      }
    });

    do {
      this.changed = false;
      pass(this.main, null);
      for (const fn of this.functions.values()) pass(fn.node.body, fn);
    } while (this.changed);

    // Anything still unknown is never given a value, so treat it as a number.
    const settle = v => {
      v.type ||= NUMBER;
      if (v.type.kind === 'array' && !v.type.elem) v.type = { ...v.type, elem: NUMBER };
    };
    this.globals.forEach(settle);
    for (const fn of this.functions.values()) {
      fn.locals.forEach(settle);
      fn.returnType ||= NUMBER;
    }
  }

  // Best guess at a type, or null when it is not known yet. Never reports.
  infer(node, fn) {
    if (node instanceof StringNode) return STRING;
    if (node instanceof VarNode) return this.lookup(node.name, fn)?.type ?? null;
    if (node instanceof CallNode) return this.functions.get(node.name)?.returnType ?? null;
    if (node instanceof ArrayAccessNode) return this.lookup(node.name, fn)?.type?.elem ?? null;
    if (node instanceof ArrayLiteralNode) {
      const elem = node.elements.map(e => this.infer(e, fn)).find(Boolean) ?? null;
      return { kind: 'array', size: node.elements.length, elem };
    }
    if (node instanceof BinOpNode && node.op.tokenKind === TokenType.PLUS) {
      const sides = [this.infer(node.left, fn), this.infer(node.right, fn)];
      if (sides.some(t => t?.kind === 'string')) return STRING;
      return sides.every(Boolean) ? NUMBER : null;
    }
    return NUMBER;
  }

  // --- Checking ------------------------------------------------------------

  report(message, loc = this.loc) {
    this.problems.push({ ...loc, message });
  }

  // Runs body with errors pointing at node, then restores the previous position.
  at(node, body) {
    const previous = this.loc;
    this.loc = node.loc || previous;
    const result = body();
    this.loc = previous;
    return result;
  }

  checkBlock(statements, ctx) {
    for (const node of statements) this.at(node, () => this.checkStatement(node, ctx));
  }

  checkStatement(node, ctx) {
    const { fn } = ctx;
    const inLoop = { ...ctx, loops: ctx.loops + 1 };

    if (node instanceof LetNode || node instanceof AssignmentNode) {
      this.checkAssignment(node, fn);
    } else if (node instanceof ArrayAssignmentNode) {
      const elem = this.checkElement(node, fn);
      const type = this.check(node.expr, fn);
      if (!elem || !type) return;
      if (node.op) this.checkOperator(node.op, elem, type);
      const result = node.op && elem.kind === 'string' ? STRING : type;
      if (result.kind !== elem.kind) {
        this.report(`${node.name} holds ${elem.kind === 'string' ? 'strings' : 'numbers'}, so an element can't be set to ${describe(result)}`);
      }
    } else if (node.expr instanceof VarNode && node instanceof ExpressionStatementNode && !this.lookup(node.expr.name, fn)) {
      this.reportUndefinedVariable(node.expr.name, fn, STATEMENT_WORDS);
    } else if (node instanceof PrintNode || node instanceof ExpressionStatementNode) {
      this.check(node.expr, fn);
    } else if (node instanceof InputNode) {
      const { type } = this.lookup(node.name, fn);
      if (type.kind === 'array') this.report(`input can't read into ${node.name}, which is an array`);
    } else if (node instanceof IfNode) {
      this.checkCondition('if', node.condition, fn);
      this.checkBlock(node.then_block, ctx);
      if (node.else_block) this.checkBlock(node.else_block, ctx);
    } else if (node instanceof WhileNode) {
      this.checkCondition('while', node.condition, fn);
      this.checkBlock(node.body, inLoop);
    } else if (node instanceof ForNode) {
      this.checkAssignment(node.init, fn);
      this.checkCondition('for', node.condition, fn);
      if (node.increment instanceof AssignmentNode) {
        if (node.increment.expr instanceof ArrayLiteralNode) this.report("A for loop step can't assign an array");
        this.checkAssignment(node.increment, fn);
      } else {
        this.check(node.increment, fn);
      }
      this.checkBlock(node.body, inLoop);
    } else if (node instanceof BreakNode || node instanceof ContinueNode) {
      const word = node instanceof BreakNode ? 'break' : 'continue';
      if (ctx.loops === 0) this.report(`${word} can only be used inside a loop`);
    } else if (node instanceof ReturnNode) {
      if (!fn) {
        this.report('return can only be used inside a function');
      } else if (node.expr) {
        const type = this.check(node.expr, fn);
        if (type && type.kind !== fn.returnType.kind) {
          this.report(`${fn.name} returns ${describe(fn.returnType)} elsewhere, so it can't return ${describe(type)} here`);
        }
      }
    } else if (node instanceof FunctionNode) {
      this.report('Functions can only be defined at the top level');
    } else {
      throw new Error(`No analysis for ${node.kind}`);
    }
  }

  checkAssignment(node, fn) {
    if (!node.expr) return;
    const { type } = this.lookup(node.name, fn);
    const value = node.expr instanceof ArrayLiteralNode
      ? this.checkArrayLiteral(node.expr, fn)
      : this.check(node.expr, fn);
    if (!value) return;
    if (value.kind !== type.kind) {
      this.report(`${node.name} is ${describe(type)}, so it can't be set to ${describe(value)}`);
    } else if (type.kind === 'array') {
      if (value.size !== type.size) {
        this.report(`${node.name} has ${type.size} element${type.size === 1 ? '' : 's'}, so it can't be set to an array of ${value.size}`);
      } else if (value.elem && value.elem.kind !== type.elem.kind) {
        this.report(`${node.name} holds ${type.elem.kind === 'string' ? 'strings' : 'numbers'}, so it can't be set to an array of ${value.elem.kind === 'string' ? 'strings' : 'numbers'}`);
      }
    }
  }

  checkArrayLiteral(node, fn) {
    let elem = null;
    for (const element of node.elements) {
      if (element instanceof ArrayLiteralNode) {
        this.report('Nested arrays are not supported');
        return null;
      }
      const type = this.check(element, fn);
      if (!type) return null;
      elem ||= type;
      if (type.kind !== elem.kind) {
        this.report('Array elements must all be the same type');
        return null;
      }
    }
    return { kind: 'array', size: node.elements.length, elem: elem || NUMBER };
  }

  checkCondition(word, node, fn) {
    const type = this.check(node, fn);
    if (type && type.kind !== 'double') this.report(`The ${word} condition must be a number or boolean, not ${describe(type)}`);
  }

  // Checks name[index] and returns the element type.
  checkElement(node, fn) {
    const index = this.check(node.index, fn);
    if (index && index.kind !== 'double') this.report(`An array index must be a number, not ${describe(index)}`);
    const variable = this.lookup(node.name, fn);
    if (!variable) {
      this.reportUndefinedVariable(node.name, fn);
      return null;
    }
    if (variable.type.kind !== 'array') {
      this.report(`${node.name} is not an array`);
      return null;
    }
    return variable.type.elem;
  }

  // Checks an expression and returns its type, or null if it was reported as wrong.
  check(node, fn) {
    const type = this.at(node, () => this.checkExpression(node, fn));
    this.types.set(node, type);
    return type;
  }

  checkExpression(node, fn) {
    if (node instanceof NumberNode) {
      if (!Number.isFinite(node.value)) {
        this.report('This number is too large');
        return null;
      }
      return NUMBER;
    }
    if (node instanceof BooleanNode) return NUMBER;
    if (node instanceof StringNode) return STRING;
    if (node instanceof VarNode) {
      const variable = this.lookup(node.name, fn);
      if (!variable) {
        this.reportUndefinedVariable(node.name, fn);
        return null;
      }
      if (variable.type.kind === 'array') {
        this.report(`${node.name} is an array, so it needs an index, like ${node.name}[0]`);
        return null;
      }
      return variable.type;
    }
    if (node instanceof ArrayAccessNode) return this.checkElement(node, fn);
    if (node instanceof ArrayLiteralNode) {
      this.report('An array can only be created by assigning it to a variable');
      return null;
    }
    if (node instanceof CallNode) return this.checkCall(node, fn);
    if (node instanceof BinOpNode) {
      const left = this.check(node.left, fn);
      const right = this.check(node.right, fn);
      return left && right ? this.checkOperator(node.op, left, right) : null;
    }
    if (node instanceof UnaryOpNode) {
      const type = this.check(node.expr, fn);
      if (type && type.kind !== 'double') {
        this.report(`${node.op.tokenText} needs a number, got ${describe(type)}`);
        return null;
      }
      return type;
    }
    if (node instanceof PrefixOpNode || node instanceof PostfixOpNode) {
      const op = node.op.tokenText;
      if (!(node.expr instanceof VarNode || node.expr instanceof ArrayAccessNode)) {
        this.report(`${op} needs a variable or array element`);
        return null;
      }
      const type = this.check(node.expr, fn);
      if (type && type.kind !== 'double') {
        this.report(`${op} needs a number, got ${describe(type)}`);
        return null;
      }
      return type;
    }
    throw new Error(`No analysis for ${node.kind}`);
  }

  checkCall(node, fn) {
    const args = node.args.map(arg => this.checkArgument(arg, fn));
    const callee = this.functions.get(node.name);
    if (!callee) {
      this.reportUndefined('function', node.name, [...this.functions.keys(), 'print', 'input']);
      return null;
    }
    if (args.length !== callee.params.length) {
      const n = callee.params.length;
      this.report(`${node.name} expects ${n} argument${n === 1 ? '' : 's'}, got ${args.length}`);
      return callee.returnType;
    }
    args.forEach((type, i) => {
      const param = callee.params[i];
      if (type && type.kind !== param.type.kind) {
        this.report(`${node.name} takes ${describe(param.type)} for ${param.name} elsewhere, so it can't take ${describe(type)} here`, node.args[i].loc);
      }
    });
    return callee.returnType;
  }

  checkArgument(node, fn) {
    if (node instanceof ArrayLiteralNode) {
      this.report("Arrays can't be passed to a function", node.loc);
      return null;
    }
    if (node instanceof VarNode && this.lookup(node.name, fn)?.type.kind === 'array') {
      this.report(`${node.name} is an array, and arrays can't be passed to a function`, node.loc);
      return null;
    }
    return this.check(node, fn);
  }

  checkOperator(op, left, right) {
    const loc = { line: op.line, column: op.column };
    const strings = [left, right].filter(t => t.kind === 'string').length;
    if (op.tokenKind === TokenType.PLUS) return strings > 0 ? STRING : NUMBER;
    if (strings === 0) return NUMBER;
    if (COMPARISONS.has(op.tokenKind)) {
      if (strings === 2) return NUMBER;
      this.report(`${op.tokenText} can't compare a string with a number`, loc);
    } else {
      this.report(`${op.tokenText} needs numbers, got a string`, loc);
    }
    return null;
  }
}

// Analyzes a tree for a code generator that was not handed an analysis.
export function analyzeOrThrow(program) {
  const analysis = new Analyzer().analyze(program);
  if (analysis.errors.length > 0) throw new Error(analysis.errors.join('\n'));
  return analysis;
}
