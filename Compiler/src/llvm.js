import { TokenType } from './token.js';
import {
  ArrayAccessNode, FunctionNode
} from './ast.js';
import { analyzeOrThrow } from './analyzer.js';

const LLVM_TYPE = { double: 'double', string: 'i8*' };
const EMPTY_STRING = 'getelementptr inbounds ([1 x i8], [1 x i8]* @zmm.empty, i32 0, i32 0)';
const ZERO = { double: '0.000000', string: EMPTY_STRING };

const FCMP = {
  [TokenType.EQEQ]: 'oeq', [TokenType.NOTEQ]: 'une', [TokenType.LT]: 'olt',
  [TokenType.LTEQ]: 'ole', [TokenType.GT]: 'ogt', [TokenType.GTEQ]: 'oge'
};
const ICMP = {
  [TokenType.EQEQ]: 'eq', [TokenType.NOTEQ]: 'ne', [TokenType.LT]: 'slt',
  [TokenType.LTEQ]: 'sle', [TokenType.GT]: 'sgt', [TokenType.GTEQ]: 'sge'
};
const ARITHMETIC = {
  [TokenType.PLUS]: ['fadd', 'addtmp'], [TokenType.MINUS]: ['fsub', 'subtmp'],
  [TokenType.ASTERISK]: ['fmul', 'multmp'], [TokenType.SLASH]: ['fdiv', 'divtmp'],
  [TokenType.MOD]: ['frem', 'modtmp']
};
const BITWISE = {
  [TokenType.BITAND]: 'and', [TokenType.BITOR]: 'or', [TokenType.BITXOR]: 'xor'
};

const DECLARATIONS = {
  printf: 'declare i32 @printf(i8*, ...)',
  scanf: 'declare i32 @scanf(i8*, ...)',
  dprintf: 'declare i32 @dprintf(i32, i8*, ...)',
  snprintf: 'declare i32 @snprintf(i8*, i64, i8*, ...)',
  exit: 'declare void @exit(i32)',
  malloc: 'declare i8* @malloc(i64)',
  strlen: 'declare i64 @strlen(i8*)',
  strcpy: 'declare i8* @strcpy(i8*, i8*)',
  strcmp: 'declare i32 @strcmp(i8*, i8*)',
  'llvm.fptosi.sat.i64.f64': 'declare i64 @llvm.fptosi.sat.i64.f64(double)'
};

const text = (name, value) => {
  const { body, length } = encodeString(value);
  return `@${name} = private unnamed_addr constant [${length} x i8] c"${body}"`;
};
const ref = (name, value) => {
  const { length } = encodeString(value);
  return `getelementptr inbounds ([${length} x i8], [${length} x i8]* @${name}, i32 0, i32 0)`;
};

const MSG_INDEX = 'Runtime error at line %d: index %.10g is out of bounds for %s (size %d)\n';
const MSG_NO_INPUT = 'Runtime error at line %d: input(%s) has no input left to read\n';
const MSG_BAD_INPUT = 'Runtime error at line %d: input(%s) expected a number\n';
const MSG_MEMORY = 'Runtime error: out of memory\n';

// Small library linked into a program only when it is needed. Names contain a
// dot, which Z-- identifiers cannot, so they never clash with user code.
const RUNTIME = {
  // Whole numbers print without decimals, others with up to 10 significant digits.
  'zmm.number_format': { needs: [], code: `
${text('zmm.fmt.int', '%.0f')}
${text('zmm.fmt.frac', '%.10g')}
${text('zmm.fmt.nan', 'nan')}
define i8* @zmm.number_format(double %x) {
entry:
  %nan = fcmp uno double %x, 0.000000
  br i1 %nan, label %is_nan, label %finite
is_nan:
  ret i8* ${ref('zmm.fmt.nan', 'nan')}
finite:
  %above = fcmp ogt double %x, -1.0e15
  %below = fcmp olt double %x, 1.0e15
  %small = and i1 %above, %below
  br i1 %small, label %check, label %frac
check:
  %int = fptosi double %x to i64
  %back = sitofp i64 %int to double
  %whole = fcmp oeq double %back, %x
  br i1 %whole, label %is_int, label %frac
is_int:
  ret i8* ${ref('zmm.fmt.int', '%.0f')}
frac:
  ret i8* ${ref('zmm.fmt.frac', '%.10g')}
}` },
  'zmm.print_number': { needs: ['printf', 'zmm.number_format'], code: `
${text('zmm.newline', '\n')}
define void @zmm.print_number(double %x) {
entry:
  %fmt = call i8* @zmm.number_format(double %x)
  %pos = fadd double %x, 0.000000
  call i32 (i8*, ...) @printf(i8* %fmt, double %pos)
  call i32 (i8*, ...) @printf(i8* ${ref('zmm.newline', '\n')})
  ret void
}` },
  'zmm.print_string': { needs: ['printf'], code: `
${text('zmm.fmt.line', '%s\n')}
define void @zmm.print_string(i8* %s) {
entry:
  call i32 (i8*, ...) @printf(i8* ${ref('zmm.fmt.line', '%s\n')}, i8* %s)
  ret void
}` },
  'zmm.alloc': { needs: ['malloc', 'dprintf', 'exit'], code: `
${text('zmm.msg.memory', MSG_MEMORY)}
define i8* @zmm.alloc(i64 %size) {
entry:
  %ptr = call i8* @malloc(i64 %size)
  %failed = icmp eq i8* %ptr, null
  br i1 %failed, label %fail, label %ok
fail:
  call i32 (i32, i8*, ...) @dprintf(i32 2, i8* ${ref('zmm.msg.memory', MSG_MEMORY)})
  call void @exit(i32 1)
  unreachable
ok:
  ret i8* %ptr
}` },
  'zmm.number_to_string': { needs: ['zmm.alloc', 'snprintf', 'zmm.number_format'], code: `
define i8* @zmm.number_to_string(double %x) {
entry:
  %buf = call i8* @zmm.alloc(i64 32)
  %fmt = call i8* @zmm.number_format(double %x)
  %pos = fadd double %x, 0.000000
  call i32 (i8*, i64, i8*, ...) @snprintf(i8* %buf, i64 32, i8* %fmt, double %pos)
  ret i8* %buf
}` },
  'zmm.concat': { needs: ['zmm.alloc', 'strlen', 'strcpy'], code: `
define i8* @zmm.concat(i8* %a, i8* %b) {
entry:
  %alen = call i64 @strlen(i8* %a)
  %blen = call i64 @strlen(i8* %b)
  %sum = add i64 %alen, %blen
  %size = add i64 %sum, 1
  %buf = call i8* @zmm.alloc(i64 %size)
  call i8* @strcpy(i8* %buf, i8* %a)
  %tail = getelementptr inbounds i8, i8* %buf, i64 %alen
  call i8* @strcpy(i8* %tail, i8* %b)
  ret i8* %buf
}` },
  'zmm.fail_index': { needs: ['dprintf', 'exit'], code: `
${text('zmm.msg.index', MSG_INDEX)}
define void @zmm.fail_index(i32 %line, double %index, i8* %name, i32 %size) {
entry:
  call i32 (i32, i8*, ...) @dprintf(i32 2, i8* ${ref('zmm.msg.index', MSG_INDEX)}, i32 %line, double %index, i8* %name, i32 %size)
  call void @exit(i32 1)
  ret void
}` },
  'zmm.check_input': { needs: ['dprintf', 'exit'], code: `
${text('zmm.msg.noinput', MSG_NO_INPUT)}
${text('zmm.msg.badinput', MSG_BAD_INPUT)}
define void @zmm.check_input(i32 %read, i32 %line, i8* %name) {
entry:
  %ok = icmp eq i32 %read, 1
  br i1 %ok, label %done, label %failed
failed:
  %bad = icmp eq i32 %read, 0
  %msg = select i1 %bad, i8* ${ref('zmm.msg.badinput', MSG_BAD_INPUT)}, i8* ${ref('zmm.msg.noinput', MSG_NO_INPUT)}
  call i32 (i32, i8*, ...) @dprintf(i32 2, i8* %msg, i32 %line, i8* %name)
  call void @exit(i32 1)
  ret void
done:
  ret void
}` },
  'zmm.read_number': { needs: ['scanf', 'zmm.check_input'], code: `
${text('zmm.fmt.read_number', '%lf')}
define double @zmm.read_number(i32 %line, i8* %name) {
entry:
  %slot = alloca double
  store double 0.000000, double* %slot
  %read = call i32 (i8*, ...) @scanf(i8* ${ref('zmm.fmt.read_number', '%lf')}, double* %slot)
  call void @zmm.check_input(i32 %read, i32 %line, i8* %name)
  %value = load double, double* %slot
  ret double %value
}` },
  // Reads the rest of the line, up to 1023 bytes.
  'zmm.read_string': { needs: ['scanf', 'zmm.alloc', 'zmm.check_input'], code: `
${text('zmm.fmt.read_string', ' %1023[^\n]')}
define i8* @zmm.read_string(i32 %line, i8* %name) {
entry:
  %buf = call i8* @zmm.alloc(i64 1024)
  %read = call i32 (i8*, ...) @scanf(i8* ${ref('zmm.fmt.read_string', ' %1023[^\n]')}, i8* %buf)
  call void @zmm.check_input(i32 %read, i32 %line, i8* %name)
  ret i8* %buf
}` }
};

// LLVM strings are bytes, so encode as UTF-8 and escape anything that is not plain ASCII.
function encodeString(value) {
  const bytes = new TextEncoder().encode(value);
  let body = '';
  for (const byte of bytes) {
    const plain = byte >= 32 && byte <= 126 && byte !== 34 && byte !== 92;
    body += plain ? String.fromCharCode(byte) : `\\${byte.toString(16).toUpperCase().padStart(2, '0')}`;
  }
  return { body: `${body}\\00`, length: bytes.length + 1 };
}

class LLVMGenerator {
  constructor(analysis = null) {
    this.analysis = analysis;
    // Output lines are { code, range }, where range is the source that produced the line.
    this.globalLines = [];
    this.functionLines = [];
    this.lines = [];
    this.range = null;
    this.strings = new Map();
    this.used = new Set();
    this.loops = [];
    this.fn = null;
    this.line = 1;
    this.block = null;
    this.nextId = 0;
    this.blockTerminated = false;
  }

  visit(node) {
    const method = this[`visit_${node?.kind}`];
    if (!method) throw new Error(`No LLVM visitor for ${node?.kind || 'unknown node'}`);
    const { line, range } = this;
    if (node.loc) this.line = node.loc.line;
    if (node.range) this.range = node.range;
    const result = method.call(this, node);
    this.line = line;
    this.range = range;
    return result;
  }

  // Emits lines that belong to another range than the node being visited.
  within(range, emit) {
    const previous = this.range;
    this.range = range;
    const result = emit();
    this.range = previous;
    return result;
  }

  // --- Program structure -----------------------------------------------------

  visit_ProgramNode(node) {
    this.analysis ||= analyzeOrThrow(node);
    for (const { name, type, range } of this.analysis.globals.values()) {
      this.globalLines.push({ code: `@var.${name} = global ${this.typeOf(type)} ${this.zeroOf(type)}`, range });
    }
    for (const fn of this.analysis.functions.values()) this.emitFunction(fn);
    this.emitMain(node.statements.filter(s => !(s instanceof FunctionNode)), node.parts);
  }

  emitFunction(fn) {
    const params = fn.params.map(p => `${this.typeOf(p.type)} %arg.${p.name}`).join(', ');
    const { head, tail } = fn.node.parts;
    this.startFunction(fn);
    this.range = head;
    this.emit(`define ${this.typeOf(fn.returnType)} @fn.${fn.name}(${params}) {`);
    this.emitLabel('entry');
    for (const { name, type, range } of fn.locals.values()) {
      const t = this.typeOf(type);
      const initial = fn.params.some(p => p.name === name) ? `%arg.${name}` : this.zeroOf(type);
      this.within(range, () => {
        this.emit(`%${name}.addr = alloca ${t}`);
        this.emit(`store ${t} ${initial}, ${t}* %${name}.addr`);
      });
    }
    this.visitStatements(fn.node.body);
    this.range = tail;
    if (!this.blockTerminated) {
      this.emit(`ret ${this.typeOf(fn.returnType)} ${this.zeroOf(fn.returnType)}`);
    }
    this.finishFunction();
  }

  emitMain(statements, { head, tail }) {
    this.startFunction(null);
    this.range = head;
    this.emit('define i32 @main() {');
    this.emitLabel('entry');
    this.visitStatements(statements);
    this.range = tail;
    if (!this.blockTerminated) this.emit('ret i32 0');
    this.finishFunction();
  }

  startFunction(fn) {
    this.fn = fn;
    this.lines = [];
    this.blockTerminated = false;
  }

  finishFunction() {
    this.emit('}');
    // Not push(...lines), which overflows the stack on long programs.
    for (const line of this.lines) this.functionLines.push(line);
    this.functionLines.push({ code: '', range: null });
    this.lines = [];
  }

  visitStatements(statements) {
    for (const stmt of statements) {
      if (this.blockTerminated) break; // unreachable
      this.visit(stmt);
    }
  }

  // --- Statements ------------------------------------------------------------

  visit_LetNode(node) {
    const { ptr, type } = this.variable(node.name);
    if (node.expr) {
      this.assign(ptr, type, node.expr);
    } else {
      this.emit(`store ${this.typeOf(type)} ${this.zeroOf(type)}, ${this.typeOf(type)}* ${ptr}`);
    }
  }

  visit_AssignmentNode(node) {
    const { ptr, type } = this.variable(node.name);
    this.assign(ptr, type, node.expr);
  }

  assign(ptr, type, expr) {
    if (type.kind !== 'array') {
      const value = this.visit(expr);
      this.emit(`store ${this.typeOf(type)} ${value}, ${this.typeOf(type)}* ${ptr}`);
      return;
    }
    const elem = this.typeOf(type.elem);
    const values = expr.elements.map(e => this.visit(e));
    values.forEach((value, i) => this.within(expr.elements[i].range, () => {
      this.emit(`store ${elem} ${value}, ${elem}* ${this.elementAt(ptr, type, i)}`);
    }));
  }

  visit_ArrayAssignmentNode(node) {
    const { ptr, elem } = this.elementPointer(node);
    const t = this.typeOf(elem);
    let value = this.visit(node.expr);
    if (node.op) {
      const type = this.analysis.types.get(node.expr);
      value = this.operate(node.op.tokenKind, { value: this.load(ptr, elem, 'old'), type: elem }, { value, type });
    }
    this.emit(`store ${t} ${value}, ${t}* ${ptr}`);
  }

  visit_PrintNode(node) {
    const value = this.visit(node.expr);
    if (this.analysis.types.get(node.expr).kind === 'string') {
      this.emit(`call void @${this.use('zmm.print_string')}(i8* ${value})`);
    } else {
      this.emit(`call void @${this.use('zmm.print_number')}(double ${value})`);
    }
  }

  visit_InputNode(node) {
    const { ptr, type } = this.variable(node.name);
    const reader = type.kind === 'string' ? 'zmm.read_string' : 'zmm.read_number';
    const t = this.typeOf(type);
    const value = this.temp('input');
    this.emit(`${value} = call ${t} @${this.use(reader)}(i32 ${this.line}, i8* ${this.string(node.name)})`);
    this.emit(`store ${t} ${value}, ${t}* ${ptr}`);
  }

  visit_ExpressionStatementNode(node) {
    this.visit(node.expr);
  }

  visit_IfNode(node) {
    const { head, otherwise, tail } = node.parts;
    this.range = head;
    const cond = this.test(node.condition);
    const thenLabel = this.label('if_then');
    const contLabel = this.label('if_cont');
    const elseLabel = node.else_block ? this.label('if_else') : contLabel;

    this.branchIf(cond, thenLabel, elseLabel);
    this.emitLabel(thenLabel);
    this.visitStatements(node.then_block);
    this.range = otherwise || tail;
    this.branch(contLabel);
    if (node.else_block) {
      this.emitLabel(elseLabel);
      this.visitStatements(node.else_block);
      this.range = tail;
      this.branch(contLabel);
    }
    this.emitLabel(contLabel);
  }

  visit_WhileNode(node) {
    const condLabel = this.label('while_cond');
    const bodyLabel = this.label('while_body');
    const contLabel = this.label('while_cont');

    this.range = node.parts.head;
    this.branch(condLabel);
    this.emitLabel(condLabel);
    this.branchIf(this.test(node.condition), bodyLabel, contLabel);
    this.emitLabel(bodyLabel);
    this.loops.push({ exit: contLabel, next: condLabel });
    this.visitStatements(node.body);
    this.loops.pop();
    this.range = node.parts.tail;
    this.branch(condLabel);
    this.emitLabel(contLabel);
  }

  visit_ForNode(node) {
    const condLabel = this.label('for_cond');
    const bodyLabel = this.label('for_body');
    const incrLabel = this.label('for_incr');
    const contLabel = this.label('for_cont');

    this.range = node.parts.head;
    this.visit(node.init);
    this.branch(condLabel);
    this.emitLabel(condLabel);
    this.branchIf(this.test(node.condition), bodyLabel, contLabel);
    this.emitLabel(bodyLabel);
    this.loops.push({ exit: contLabel, next: incrLabel });
    this.visitStatements(node.body);
    this.loops.pop();
    this.range = node.parts.tail;
    this.branch(incrLabel);
    this.range = node.increment.range;
    this.emitLabel(incrLabel);
    this.visit(node.increment);
    this.branch(condLabel);
    this.range = node.parts.tail;
    this.emitLabel(contLabel);
  }

  visit_BreakNode() {
    this.branch(this.loops.at(-1).exit);
  }

  visit_ContinueNode() {
    this.branch(this.loops.at(-1).next);
  }

  visit_ReturnNode(node) {
    const type = this.fn.returnType;
    const value = node.expr ? this.visit(node.expr) : this.zeroOf(type);
    this.emit(`ret ${this.typeOf(type)} ${value}`);
    this.blockTerminated = true;
  }

  // --- Expressions: each returns the operand holding its value ----------------

  visit_NumberNode(node) {
    return this.doubleLiteral(node.value);
  }

  visit_BooleanNode(node) {
    return node.value ? '1.000000' : '0.000000';
  }

  visit_StringNode(node) {
    return this.string(node.value);
  }

  visit_VarNode(node) {
    const { ptr, type } = this.variable(node.name);
    return this.load(ptr, type, node.name);
  }

  visit_ArrayAccessNode(node) {
    const { ptr, elem } = this.elementPointer(node);
    return this.load(ptr, elem, node.name);
  }

  visit_CallNode(node) {
    const fn = this.analysis.functions.get(node.name);
    const args = node.args.map((arg, i) => `${this.typeOf(fn.params[i].type)} ${this.visit(arg)}`);
    const result = this.temp('calltmp');
    this.emit(`${result} = call ${this.typeOf(fn.returnType)} @fn.${node.name}(${args.join(', ')})`);
    return result;
  }

  visit_BinOpNode(node) {
    const kind = node.op.tokenKind;
    if (kind === TokenType.AND || kind === TokenType.OR) return this.logical(node);
    const operand = child => ({ value: this.visit(child), type: this.analysis.types.get(child) });
    const left = operand(node.left);
    const right = operand(node.right);
    return this.operate(kind, left, right);
  }

  operate(kind, left, right) {
    if (left.type.kind === 'string' || right.type.kind === 'string') {
      if (kind === TokenType.PLUS) return this.concat(left, right);
      const order = this.temp('strcmp');
      this.emit(`${order} = call i32 @${this.use('strcmp')}(i8* ${left.value}, i8* ${right.value})`);
      return this.fromBool(this.op('cmptmp', `icmp ${ICMP[kind]} i32 ${order}, 0`));
    }
    if (kind in ARITHMETIC) {
      const [op, hint] = ARITHMETIC[kind];
      return this.op(hint, `${op} double ${left.value}, ${right.value}`);
    }
    if (kind in FCMP) {
      return this.fromBool(this.op('cmptmp', `fcmp ${FCMP[kind]} double ${left.value}, ${right.value}`));
    }
    if (kind in BITWISE) {
      const bits = this.op('bittmp', `${BITWISE[kind]} i64 ${this.toInt(left.value)}, ${this.toInt(right.value)}`);
      return this.op('bitfp', `sitofp i64 ${bits} to double`);
    }
    throw new Error(`Unsupported binary operator: ${kind}`);
  }

  concat(left, right) {
    const [a, b] = [left, right].map(({ value, type }) => type.kind === 'string'
      ? value
      : this.op('numstr', `call i8* @${this.use('zmm.number_to_string')}(double ${value})`));
    return this.op('concat', `call i8* @${this.use('zmm.concat')}(i8* ${a}, i8* ${b})`);
  }

  // && and || only evaluate their right side when it can change the answer.
  logical(node) {
    const isAnd = node.op.tokenKind === TokenType.AND;
    const rhsLabel = this.label('logic_rhs');
    const endLabel = this.label('logic_end');

    const left = this.test(node.left);
    const leftBlock = this.block;
    this.branchIf(left, isAnd ? rhsLabel : endLabel, isAnd ? endLabel : rhsLabel);
    this.emitLabel(rhsLabel);
    const right = this.test(node.right);
    const rightBlock = this.block;
    this.branch(endLabel);
    this.emitLabel(endLabel);
    return this.fromBool(this.op('logic', `phi i1 [ ${!isAnd}, %${leftBlock} ], [ ${right}, %${rightBlock} ]`));
  }

  visit_UnaryOpNode(node) {
    const value = this.visit(node.expr);
    if (node.op.tokenKind === TokenType.MINUS) return this.op('negtmp', `fsub double 0.000000, ${value}`);
    if (node.op.tokenKind === TokenType.NOT) {
      return this.fromBool(this.op('nottmp', `fcmp oeq double ${value}, 0.000000`));
    }
    return value;
  }

  visit_PrefixOpNode(node) {
    return this.update(node).updated;
  }

  visit_PostfixOpNode(node) {
    return this.update(node).old;
  }

  update(node) {
    const ptr = node.expr instanceof ArrayAccessNode
      ? this.elementPointer(node.expr).ptr
      : this.variable(node.expr.name).ptr;
    const old = this.load(ptr, { kind: 'double' }, 'oldval');
    const op = node.op.tokenKind === TokenType.PLUSPLUS ? 'fadd' : 'fsub';
    const updated = this.op('update', `${op} double ${old}, 1.000000`);
    this.emit(`store double ${updated}, double* ${ptr}`);
    return { old, updated };
  }

  // --- Variables and memory ----------------------------------------------------

  variable(name) {
    const { fn, type } = this.analysis.lookup(name, this.fn);
    return { ptr: fn ? `%${name}.addr` : `@var.${name}`, type };
  }

  // Pointer to name[index], after checking at run time that the index is in range.
  elementPointer(node) {
    return this.within(node.parts?.target || node.range, () => this.checkedPointer(node));
  }

  checkedPointer(node) {
    const { ptr, type } = this.variable(node.name);
    const index = this.visit(node.index);
    const above = this.op('above', `fcmp ogt double ${index}, -1.000000`);
    const below = this.op('below', `fcmp olt double ${index}, ${this.doubleLiteral(type.size || -1)}`); // no index fits an empty array
    const valid = this.op('valid', `and i1 ${above}, ${below}`);
    const okLabel = this.label('index_ok');
    const failLabel = this.label('index_fail');

    this.branchIf(valid, okLabel, failLabel);
    this.emitLabel(failLabel);
    this.emit(`call void @${this.use('zmm.fail_index')}(i32 ${this.line}, double ${index}, i8* ${this.string(node.name)}, i32 ${type.size})`);
    this.emit('unreachable');
    this.blockTerminated = true;
    this.emitLabel(okLabel);
    const position = this.op('index', `fptosi double ${index} to i64`);
    return { ptr: this.elementAt(ptr, type, position), elem: type.elem };
  }

  elementAt(ptr, type, position) {
    const t = this.typeOf(type);
    return this.op('elem', `getelementptr inbounds ${t}, ${t}* ${ptr}, i32 0, i64 ${position}`);
  }

  load(ptr, type, hint) {
    const t = this.typeOf(type);
    return this.op(hint, `load ${t}, ${t}* ${ptr}`);
  }

  typeOf(type) {
    return type.kind === 'array' ? `[${type.size} x ${this.typeOf(type.elem)}]` : LLVM_TYPE[type.kind];
  }

  zeroOf(type) {
    if (type.kind !== 'array') return ZERO[type.kind];
    if (type.elem.kind === 'double' || type.size === 0) return 'zeroinitializer';
    return `[${Array(type.size).fill(`i8* ${EMPTY_STRING}`).join(', ')}]`;
  }

  // --- Emitting ------------------------------------------------------------------

  // Evaluates an expression and turns the result into an i1.
  test(node) {
    const value = this.visit(node);
    return this.within(node.range, () => this.op('boolcond', `fcmp une double ${value}, 0.000000`));
  }

  fromBool(value) {
    return this.op('booltmp', `uitofp i1 ${value} to double`);
  }

  toInt(value) {
    return this.op('int', `call i64 @${this.use('llvm.fptosi.sat.i64.f64')}(double ${value})`);
  }

  // Marks a runtime or library function as needed and returns its name.
  use(name) {
    if (!this.used.has(name)) {
      this.used.add(name);
      RUNTIME[name]?.needs.forEach(n => this.use(n));
    }
    return name;
  }

  string(value) {
    if (!this.strings.has(value)) this.strings.set(value, { name: `zmm.str.${this.strings.size}`, range: this.range });
    return ref(this.strings.get(value).name, value);
  }

  doubleLiteral(value) {
    if (Number.isInteger(value) && Math.abs(value) < 1e15) return value.toFixed(6);
    // Hex is the only spelling LLVM accepts for every double without rounding it.
    const view = new DataView(new ArrayBuffer(8));
    view.setFloat64(0, value);
    return `0x${view.getBigUint64(0).toString(16).toUpperCase().padStart(16, '0')}`;
  }

  emit(code) {
    this.lines.push({ code, range: this.range });
  }

  op(hint, code) {
    const result = this.temp(hint);
    this.emit(`${result} = ${code}`);
    return result;
  }

  branch(label) {
    if (this.blockTerminated) return;
    this.emit(`br label %${label}`);
    this.blockTerminated = true;
  }

  branchIf(cond, yes, no) {
    this.emit(`br i1 ${cond}, label %${yes}, label %${no}`);
    this.blockTerminated = true;
  }

  emitLabel(label) {
    this.emit(`${label}:`);
    this.block = label;
    this.blockTerminated = false;
  }

  // Values and labels share one namespace in LLVM, so they share one counter.
  temp(hint) {
    return `%${hint}.${this.nextId++}`;
  }

  label(prefix) {
    return `${prefix}.${this.nextId++}`;
  }

  // Returns { code, ranges, runtime }: ranges has the source range behind each line, or null,
  // and runtime lists the { start, end } line indexes that are library code.
  output() {
    this.use('printf');
    const library = code => code.split('\n').map(line => ({ code: line, range: null }));
    const pick = (from, take) => Object.keys(from).filter(n => this.used.has(n)).flatMap(n => library(take(from[n])));

    const head = [...pick(DECLARATIONS, code => code), ...library(`\n${text('zmm.empty', '')}`)];
    const program = [
      ...this.globalLines,
      ...[...this.strings].map(([value, { name, range }]) => ({ code: text(name, value), range })),
      ...library(''),
      ...this.functionLines
    ];
    const tail = pick(RUNTIME, entry => entry.code);

    const lines = [...head, ...program, ...tail];
    const programEnd = head.length + program.length;
    return {
      code: lines.map(line => line.code).join('\n'),
      ranges: lines.map(line => line.range),
      runtime: [{ start: 0, end: head.length }, { start: programEnd, end: lines.length }].filter(r => r.end > r.start)
    };
  }

  generate() {
    return this.output().code;
  }
}

export { LLVMGenerator };
