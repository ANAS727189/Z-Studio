import { TokenType } from './token.js';
import { compileWith } from './frontend.js';
import {
  encodeModule, float64, functionBody, functionType, name, signed, unsigned, vector,
  F64, I32, I64, NOTHING, OP, TEXT
} from './wasm-binary.js';

const VALUE_TYPE = { double: F64, string: TEXT };

const NUMBER_COMPARE = {
  [TokenType.EQEQ]: OP.f64_eq, [TokenType.NOTEQ]: OP.f64_ne, [TokenType.LT]: OP.f64_lt,
  [TokenType.LTEQ]: OP.f64_le, [TokenType.GT]: OP.f64_gt, [TokenType.GTEQ]: OP.f64_ge
};
// Applied to the result of compare and 0.
const STRING_COMPARE = {
  [TokenType.EQEQ]: OP.i32_eq, [TokenType.NOTEQ]: OP.i32_ne, [TokenType.LT]: OP.i32_lt_s,
  [TokenType.LTEQ]: OP.i32_le_s, [TokenType.GT]: OP.i32_gt_s, [TokenType.GTEQ]: OP.i32_ge_s
};
const ARITHMETIC = {
  [TokenType.PLUS]: OP.f64_add, [TokenType.MINUS]: OP.f64_sub,
  [TokenType.ASTERISK]: OP.f64_mul, [TokenType.SLASH]: OP.f64_div
};
const BITWISE = {
  [TokenType.BITAND]: OP.i64_and, [TokenType.BITOR]: OP.i64_or, [TokenType.BITXOR]: OP.i64_xor
};

// What wasm-runtime.js provides: name, parameters, results.
const HOST = [
  ['print_number', [F64], []],
  ['print_string', [TEXT], []],
  ['number_to_string', [F64], [TEXT]],
  ['concat', [TEXT, TEXT], [TEXT]],
  ['compare', [TEXT, TEXT], [I32]],
  ['fmod', [F64, F64], [F64]],
  ['read_number', [I32], [F64]],
  ['read_string', [I32], [TEXT]],
  ['fail_index', [I32, F64], []],
  ['fail_stack', [], []],
  ['look', [], []]
];
// Functions every module has, after the imported ones. The program's own come next.
const LIBRARY = ['count_step', 'remainder'];
const FUNCTION_INDEX = new Map([...HOST.map(([id]) => id), ...LIBRARY].map((id, i) => [id, i]));

// Module globals, in order, after the imported strings. The variables come last.
const NUMBERS_TOP = 0; // where the next call puts its number arrays: a memory address
const STRINGS_TOP = 1; // and its string arrays: a table index
const WAITING = 2; // see Output in wasm-runtime.js
const VARIABLES = 3;

const PAGE = 65536;
// The most room for the arrays of all running calls: 64 MB of numbers and 8 million strings.
const MAX_STACK_PAGES = 1024;
const MAX_STACK_STRINGS = 1 << 23;
// How much more than needed to add when that room has to grow.
const SPARE_PAGES = 15;
const SPARE_STRINGS = 1024;

const ENDS_BLOCK = new Set(['ReturnNode', 'BreakNode', 'ContinueNode']);

const isLogical = kind => kind === TokenType.AND || kind === TokenType.OR;

// Whether evaluating an expression could read an array.
const readsArrays = node => node.kind === 'CallNode' || node.kind === 'ArrayAccessNode'
  || [node.left, node.right, node.expr].some(child => child && readsArrays(child));

// How much space an element takes: bytes of memory for a number, a table entry for a string.
const STEP = { double: 8, string: 1 };

// Where a function, or the main program, keeps its arrays. arrays is how much space its
// variables take, and size adds what it needs to build literals. A function finds the start
// of the region in the local called base. That of the main program is at 0.
const newRegions = isMain => ({
  double: { kind: 'double', isMain, arrays: 0, size: 0, base: null },
  string: { kind: 'string', isMain, arrays: 0, size: 0, base: null }
});

/**
 * Generates a WebAssembly module. Numbers are f64 and strings are externref, so the engine
 * frees them. The arrays of the main program are at the bottom of the memory and the table.
 * Above them is a stack with the arrays of every running call.
 */
export class WasmGenerator {
  constructor(analysis) {
    this.analysis = analysis;
    this.signatures = new Map(); // encoded function type -> index
    this.places = []; // positions in the source that can fail at run time
    this.line = 1;
    this.range = null; // the source of the code being emitted, for debugInfo

    // Strings are imported constants. Imports are numbered first, so find them all now.
    this.texts = new Map([['', 0]]);
    for (const node of analysis.types.keys()) {
      if (node.kind === 'StringNode' && !this.texts.has(node.value)) this.texts.set(node.value, this.texts.size);
    }

    this.functionIndex = new Map(FUNCTION_INDEX);
    for (const id of analysis.functions.keys()) this.functionIndex.set(`fn.${id}`, this.functionIndex.size);
    this.functionIndex.set('main', this.functionIndex.size);

    this.globals = [];
    this.globalRegions = newRegions(true);
    this.globalSlots = this.layOut(analysis.globals, this.globalRegions, ({ type }) => {
      this.globals.push(type.kind);
      return this.globalIndex(VARIABLES + this.globals.length - 1);
    });
  }

  visit_ProgramNode(node) {
    this.compiled = [
      this.countStep(),
      this.remainder(),
      ...[...this.analysis.functions.values()].map(fn => this.userFunction(fn)),
      this.mainFunction(node.statements.filter(statement => statement.kind !== 'FunctionNode'), node.parts)
    ];
    return encodeModule({
      imports: [
        ...HOST.map(([id, params, results]) => [...name('host'), ...name(id), 0, ...this.signature(params, results)]),
        ...[...this.texts.values()].map(i => [...name('text'), ...name(String(i)), 3, TEXT, 0])
      ],
      types: [...this.signatures.values()].map(({ type }) => type),
      functions: this.compiled,
      ...this.storage(),
      exports: [
        [...name('main'), 0, ...unsigned(this.functionIndex.get('main'))],
        [...name('waiting'), 3, ...unsigned(this.globalIndex(WAITING))]
      ],
      custom: {
        name: 'zmm',
        bytes: [...new TextEncoder().encode(JSON.stringify({ texts: [...this.texts.keys()], places: this.places }))]
      }
    });
  }

  // Names and source ranges, which are not part of the module, for wasm-wat.js.
  debugInfo() {
    const strings = new Map([['', null]]);
    for (const { kind, value, range } of this.analysis.types.keys()) {
      if (kind === 'StringNode' && !strings.has(value)) strings.set(value, range);
    }
    const variables = [...this.analysis.globals.values()].filter(({ type }) => type.kind !== 'array');
    return {
      functionNames: [...this.functionIndex.keys()],
      functions: this.compiled.map(fn => fn.debug),
      globals: [
        ...[...strings].map(([text, range]) => ({ name: `text.${this.texts.get(text)}`, text, range })),
        ...['zmm.numbers_top', 'zmm.strings_top', 'zmm.waiting'].map(id => ({ name: id, range: null })),
        ...variables
      ]
    };
  }

  // The memory, the table and the globals.
  storage() {
    const bytes = this.globalRegions.double.size;
    const slots = this.globalRegions.string.size;
    const pages = Math.ceil(bytes / PAGE);
    const counter = value => [I32, 1, OP.i32_const, signed(value), OP.end].flat();
    const variable = {
      double: [F64, 1, OP.f64_const, float64(0), OP.end].flat(),
      string: [TEXT, 1, OP.global_get, unsigned(this.texts.get('')), OP.end].flat()
    };
    return {
      memory: { min: pages, max: pages + MAX_STACK_PAGES },
      table: { min: slots, max: slots + MAX_STACK_STRINGS },
      globals: [counter(bytes), counter(slots), counter(0), ...this.globals.map(kind => variable[kind])]
    };
  }

  // Gives every variable a slot: { index } of a local or global, or for arrays { region, offset }.
  layOut(variables, regions, scalarIndex) {
    const slots = new Map();
    for (const [id, variable] of variables) {
      const { kind, elem, size } = variable.type;
      if (kind !== 'array') {
        slots.set(id, { index: scalarIndex(variable) });
        continue;
      }
      const region = regions[elem.kind];
      slots.set(id, { region, offset: region.size });
      region.size += size * STEP[elem.kind];
      region.arrays = region.size;
    }
    return slots;
  }

  // --- Functions -----------------------------------------------------------------

  userFunction(fn) {
    const params = fn.params.map(p => valueType(p.type));
    this.startFunction(params, [valueType(fn.returnType)], fn);
    this.regions = newRegions(false);
    this.slots = this.layOut(fn.locals, this.regions, variable => {
      const param = fn.params.indexOf(variable);
      return param >= 0 ? param : this.addLocal(valueType(variable.type), variable.name, variable.range);
    });

    const { head, tail } = fn.node.parts;
    for (const [id, { type, range }] of fn.locals) {
      this.range = range;
      if (type.kind === 'string' && this.slots.get(id).index >= params.length) this.clear(id);
    }
    this.range = head;
    // return jumps to the end of this block, so there is one place that leaves the frame.
    this.open(OP.block, valueType(fn.returnType));
    this.visitStatements(fn.node.body);
    this.range = tail;
    this.pushZero(fn.returnType);
    this.close();

    const { code, marks } = this;
    this.code = [];
    this.marks = [];
    this.range = head;
    this.emitStep();
    this.enterFrame();
    for (const { start, range } of marks) this.marks.push({ start: start + this.code.length, range });
    this.range = tail;
    for (const byte of code) this.code.push(byte);
    this.leaveFrame();
    return this.finishFunction();
  }

  mainFunction(statements, { head, tail }) {
    this.startFunction([], []);
    this.head = head;
    this.tail = tail;
    this.range = head;
    this.regions = this.globalRegions;
    this.slots = new Map();
    this.fillArrays(this.regions.string);
    this.visitStatements(statements);
    this.range = tail;
    return this.finishFunction();
  }

  // Called for every loop step and call while output is waiting to be shown.
  countStep() {
    this.startFunction([], []);
    const waiting = unsigned(this.globalIndex(WAITING));
    this.emit(OP.global_get, waiting, OP.i32_const, signed(1), OP.i32_sub, OP.global_set, waiting);
    this.emit(OP.global_get, waiting, OP.i32_eqz);
    this.open(OP.if);
    this.call('look');
    this.close();
    return this.finishFunction();
  }

  // fmod, with a shortcut for whole numbers, which most programs use.
  remainder() {
    this.startFunction([F64, F64], [F64]);
    const numbers = [0, 1];
    const wholes = [this.addLocal(I64), this.addLocal(I64)];
    this.emit(OP.i32_const, signed(1));
    numbers.forEach((number, i) => {
      this.getLocal(number);
      this.emit(OP.i64_trunc_sat_f64_s);
      this.setLocal(wholes[i]);
      this.getLocal(number);
      this.emit(OP.f64_abs, OP.f64_const, float64(2 ** 53), OP.f64_lt, OP.i32_and);
      this.getLocal(wholes[i]);
      this.emit(OP.f64_convert_i64_s);
      this.getLocal(number);
      this.emit(OP.f64_eq, OP.i32_and);
    });
    this.getLocal(wholes[1]);
    this.emit(OP.i64_eqz, OP.i32_eqz, OP.i32_and);

    this.open(OP.if, F64);
    wholes.forEach(whole => this.getLocal(whole));
    this.emit(OP.i64_rem_s, OP.f64_convert_i64_s);
    this.getLocal(numbers[0]);
    this.emit(OP.f64_copysign); // a result of 0 has the sign of the left side too
    this.emit(OP.else);
    numbers.forEach(number => this.getLocal(number));
    this.call('fmod');
    this.close();
    return this.finishFunction();
  }

  startFunction(params, results, fn = null) {
    this.fn = fn;
    this.type = this.signature(params, results);
    this.paramCount = params.length;
    this.locals = [];
    this.temps = new Map();
    this.code = [];
    this.marks = []; // { start, range }: from this byte of code on, the source is range
    this.names = params.map((_, i) => fn?.params[i] ?? { name: `zmm.${i}`, range: null }); // of params and locals
    this.head = fn?.node.parts.head ?? null;
    this.tail = fn?.node.parts.tail ?? null;
    this.range = this.head;
    this.depth = 0; // how many blocks are open
    this.loops = [];
  }

  finishFunction() {
    const { head, tail, names, marks } = this;
    return { type: this.type, body: functionBody(this.locals, this.code), debug: { head, tail, locals: names, marks } };
  }

  // --- The stack of arrays ---------------------------------------------------------

  // Makes room for the arrays of a call and empties them, since earlier calls used the same space.
  enterFrame() {
    const { double: numbers, string: strings } = this.regions;
    if (numbers.size > 0) {
      this.raiseTop(NUMBERS_TOP, numbers);
      this.emit(OP.memory_size, OP.i32_const, signed(16), OP.i32_shl, OP.i32_gt_u);
      this.growOrFail(() => {
        this.emit(OP.i32_const, signed(Math.ceil(numbers.size / PAGE) + SPARE_PAGES), OP.memory_grow);
      });
    }
    if (strings.size > 0) {
      this.raiseTop(STRINGS_TOP, strings);
      this.emit(OP.table_size, OP.i32_gt_u);
      this.growOrFail(() => {
        this.pushText('');
        // Doubles, because some browsers copy the table to grow it.
        this.emit(OP.table_size, OP.i32_const, signed(strings.size + SPARE_STRINGS), OP.i32_add, OP.table_grow);
      });
    }
    this.fillArrays(numbers);
    this.fillArrays(strings);
  }

  // Moves the top of a stack up by a frame, and leaves the new top as a value.
  raiseTop(top, region) {
    this.emit(OP.global_get, unsigned(this.globalIndex(top)));
    this.emit(OP.local_tee, unsigned(this.baseOf(region)));
    this.emit(OP.i32_const, signed(region.size), OP.i32_add);
    this.emit(OP.global_set, unsigned(this.globalIndex(top)));
    this.emit(OP.global_get, unsigned(this.globalIndex(top)));
  }

  // Takes a condition. grow leaves -1 when there is no more room.
  growOrFail(grow) {
    this.open(OP.if);
    grow();
    this.emit(OP.i32_const, signed(-1), OP.i32_eq);
    this.open(OP.if);
    this.call('fail_stack');
    this.close();
    this.close();
  }

  leaveFrame() {
    const { double: numbers, string: strings } = this.regions;
    for (const [top, region] of [[NUMBERS_TOP, numbers], [STRINGS_TOP, strings]]) {
      if (region.size === 0) continue;
      this.getLocal(region.base);
      this.emit(OP.global_set, unsigned(this.globalIndex(top)));
    }
  }

  // Sets all arrays in a region to 0 or "".
  fillArrays(region) {
    if (region.arrays > 0) this.fill({ region, offset: 0 }, region.arrays);
  }

  fill(slot, size) {
    this.pushAddress(slot);
    if (slot.region.kind === 'double') {
      this.emit(OP.i32_const, signed(0), OP.i32_const, signed(size), OP.memory_fill);
    } else {
      this.pushText('');
      this.emit(OP.i32_const, signed(size), OP.table_fill);
    }
  }

  baseOf(region) {
    region.base ??= this.addLocal(I32, region.kind === 'double' ? 'zmm.numbers' : 'zmm.strings');
    return region.base;
  }

  pushAddress({ region, offset }) {
    this.emit(OP.i32_const, signed(offset));
    this.addBase(region);
  }

  addBase(region) {
    if (region.isMain) return;
    this.getLocal(this.baseOf(region));
    this.emit(OP.i32_add);
  }

  // --- Statements ------------------------------------------------------------------

  // Run time errors name the line of the innermost node that knows its line.
  visit(node) {
    const { line, range } = this;
    if (node.loc) this.line = node.loc.line;
    if (node.range) this.range = node.range;
    this[`visit_${node.kind}`](node);
    this.line = line;
    this.range = range;
  }

  visitStatements(statements) {
    for (const statement of statements) {
      this.visit(statement);
      if (ENDS_BLOCK.has(statement.kind)) break; // the rest can't run
    }
  }

  visit_LetNode(node) {
    if (node.expr) this.visit_AssignmentNode(node);
    else this.clear(node.name);
  }

  visit_AssignmentNode(node) {
    const { type, slot } = this.variable(node.name);
    if (type.kind === 'array') {
      this.assignArray(slot, node.expr.elements);
    } else {
      this.visit(node.expr);
      this.setVariable(node.name);
    }
  }

  // Elements that may read the array being replaced are first put aside in the space for literals.
  assignArray(slot, elements) {
    if (elements.length === 0) return;
    const { kind } = slot.region;
    const size = elements.length * STEP[kind];
    const putAside = elements.some(readsArrays);
    const own = this.regions[kind];
    const target = putAside ? { region: own, offset: own.arrays } : slot;
    const { range } = this;

    elements.forEach((element, i) => {
      this.range = element.range;
      this.pushAddress({ region: target.region, offset: target.offset + i * STEP[kind] });
      this.visit(element);
      this.storeElement({ type: { kind }, offset: 0 });
    });
    this.range = range;
    if (!putAside) return;
    own.size = Math.max(own.size, own.arrays + size);
    this.pushAddress(slot);
    this.pushAddress(target);
    this.emit(OP.i32_const, signed(size), kind === 'double' ? OP.memory_copy : OP.table_copy);
  }

  visit_ArrayAssignmentNode(node) {
    const element = this.pushElement(node);
    if (!node.op) {
      this.visit(node.expr);
      this.storeElement(element);
      return;
    }
    // The right side runs before the element is read, and could change it.
    const address = this.temp('target', I32);
    this.emit(OP.local_tee, unsigned(address));
    this.visit(node.expr);
    const right = this.analysis.types.get(node.expr);
    const value = this.temp(`right_${right.kind}`, valueType(right));
    this.setLocal(value);

    const kind = node.op.tokenKind;
    this.getLocal(address);
    this.loadElement(element);
    this.convert(element.type, kind, element.type);
    this.getLocal(value);
    this.convert(right, kind, element.type);
    this.operate(kind, element.type);
    this.storeElement(element);
  }

  visit_PrintNode(node) {
    this.visit(node.expr);
    this.call(this.isString(node.expr) ? 'print_string' : 'print_number');
  }

  visit_InputNode(node) {
    const { type } = this.variable(node.name);
    this.pushPlace({ name: node.name });
    this.call(type.kind === 'string' ? 'read_string' : 'read_number');
    this.setVariable(node.name);
  }

  visit_ExpressionStatementNode(node) {
    this.visit(node.expr);
    this.emit(OP.drop);
  }

  visit_IfNode(node) {
    const { head, otherwise, tail } = node.parts;
    this.range = head;
    this.condition(node.condition);
    this.open(OP.if);
    this.visitStatements(node.then_block);
    if (node.else_block) {
      this.range = otherwise;
      this.emit(OP.else);
      this.visitStatements(node.else_block);
    }
    this.range = tail;
    this.close();
  }

  visit_WhileNode(node) {
    this.loop(node, () => {});
  }

  visit_ForNode(node) {
    this.visit(node.init);
    this.loop(node, () => {
      this.visit(node.increment);
      if (node.increment.kind === 'PostfixOpNode') this.emit(OP.drop);
    });
  }

  loop({ condition, body, increment, parts }, advance) {
    this.range = parts.head;
    const exit = this.open(OP.block);
    const again = this.open(OP.loop);
    this.emitStep();
    this.condition(condition);
    this.emit(OP.i32_eqz, OP.br_if, unsigned(this.depth - exit));
    const next = this.open(OP.block);
    this.loops.push({ exit, next });
    this.visitStatements(body);
    this.loops.pop();
    this.range = parts.tail;
    this.close();
    this.range = increment?.range ?? parts.tail;
    advance();
    this.jump(again);
    this.range = parts.tail;
    this.close();
    this.close();
  }

  visit_BreakNode() {
    this.jump(this.loops.at(-1).exit);
  }

  visit_ContinueNode() {
    this.jump(this.loops.at(-1).next);
  }

  visit_ReturnNode(node) {
    this.visit(node.expr);
    this.jump(1); // the block around the body
  }

  // --- Expressions: each leaves its value on the stack -------------------------------

  visit_NumberNode(node) {
    this.pushNumber(node.value);
  }

  visit_BooleanNode(node) {
    this.pushNumber(node.value ? 1 : 0);
  }

  visit_StringNode(node) {
    this.pushText(node.value);
  }

  visit_VarNode(node) {
    this.getVariable(node.name);
  }

  visit_ArrayAccessNode(node) {
    this.loadElement(this.pushElement(node));
  }

  visit_CallNode(node) {
    node.args.forEach(arg => this.visit(arg));
    this.call(`fn.${node.name}`);
  }

  visit_BinOpNode(node) {
    if (this.isTruth(node)) {
      this.condition(node);
      this.emit(OP.f64_convert_i32_u);
      return;
    }
    const kind = node.op.tokenKind;
    const { types } = this.analysis;
    for (const side of [node.left, node.right]) {
      this.visit(side);
      this.convert(types.get(side), kind, types.get(node));
    }
    this.operate(kind, types.get(node));
  }

  // Turns the value on the stack into what an operator with this result needs.
  convert(type, kind, result) {
    if (result.kind === 'string') {
      if (type.kind !== 'string') this.call('number_to_string');
    } else if (kind in BITWISE) {
      this.emit(OP.i64_trunc_sat_f64_s);
    }
  }

  // Combines two converted values.
  operate(kind, result) {
    if (result.kind === 'string') this.call('concat');
    else if (kind in BITWISE) this.emit(BITWISE[kind], OP.f64_convert_i64_s);
    else if (kind === TokenType.MOD) this.call('remainder');
    else this.emit(ARITHMETIC[kind]);
  }

  // Whether a node is true or false by nature, so that a condition needs no comparison with 0.
  isTruth({ kind, op }) {
    if (kind === 'UnaryOpNode') return op.tokenKind === TokenType.NOT;
    return kind === 'BinOpNode' && (op.tokenKind in NUMBER_COMPARE || isLogical(op.tokenKind));
  }

  // Leaves 1 or 0 as an i32. Everything except 0 is true, even nan.
  condition(node) {
    const { line, range } = this;
    if (node.range) this.range = node.range;
    if (!this.isTruth(node)) {
      this.visit(node);
      this.pushNumber(0);
      this.emit(OP.f64_ne);
      this.range = range;
      return;
    }
    if (node.loc) this.line = node.loc.line;
    const kind = node.op.tokenKind;
    if (kind === TokenType.NOT) {
      this.condition(node.expr);
      this.emit(OP.i32_eqz);
    } else if (isLogical(kind)) {
      this.condition(node.left);
      this.open(OP.if, I32);
      if (kind === TokenType.AND) this.condition(node.right);
      else this.emit(OP.i32_const, signed(1));
      this.emit(OP.else);
      if (kind === TokenType.OR) this.condition(node.right);
      else this.emit(OP.i32_const, signed(0));
      this.close();
    } else {
      this.visit(node.left);
      this.visit(node.right);
      this.compare(kind, this.isString(node.left));
    }
    this.line = line;
    this.range = range;
  }

  compare(kind, isText) {
    if (isText) {
      this.call('compare');
      this.emit(OP.i32_const, signed(0), STRING_COMPARE[kind]);
    } else {
      this.emit(NUMBER_COMPARE[kind]);
    }
  }

  visit_UnaryOpNode(node) {
    const kind = node.op.tokenKind;
    if (kind === TokenType.NOT) {
      this.condition(node);
      this.emit(OP.f64_convert_i32_u);
    } else if (kind === TokenType.MINUS) {
      this.pushNumber(0);
      this.visit(node.expr);
      this.emit(OP.f64_sub);
    } else {
      this.visit(node.expr);
    }
  }

  visit_PrefixOpNode(node) {
    this.update(node, true);
  }

  visit_PostfixOpNode(node) {
    this.update(node, false);
  }

  // ++ and --. Leaves the new value, or the old one.
  update({ expr, op }, wantsNew) {
    const step = () => {
      this.pushNumber(1);
      this.emit(op.tokenKind === TokenType.PLUSPLUS ? OP.f64_add : OP.f64_sub);
    };
    if (expr.kind === 'VarNode') {
      this.getVariable(expr.name);
      if (!wantsNew) this.getVariable(expr.name);
      step();
      this.setVariable(expr.name);
      if (wantsNew) this.getVariable(expr.name);
      return;
    }
    const element = this.pushElement(expr);
    const address = this.temp('element', I32);
    const value = this.temp('value', F64);
    this.emit(OP.local_tee, unsigned(address));
    this.getLocal(address);
    this.loadElement(element);
    if (!wantsNew) this.emit(OP.local_tee, unsigned(value));
    step();
    if (wantsNew) this.emit(OP.local_tee, unsigned(value));
    this.storeElement(element);
    this.getLocal(value);
  }

  // --- Variables and arrays ------------------------------------------------------------

  variable(id) {
    const { fn, type } = this.analysis.lookup(id, this.fn);
    return { type, isLocal: Boolean(fn), slot: (fn ? this.slots : this.globalSlots).get(id) };
  }

  getVariable(id) {
    const { isLocal, slot } = this.variable(id);
    this.emit(isLocal ? OP.local_get : OP.global_get, unsigned(slot.index));
  }

  setVariable(id) {
    const { isLocal, slot } = this.variable(id);
    this.emit(isLocal ? OP.local_set : OP.global_set, unsigned(slot.index));
  }

  // Sets a variable to what it is before it gets a value.
  clear(id) {
    const { type, slot } = this.variable(id);
    if (type.kind !== 'array') {
      this.pushZero(type);
      this.setVariable(id);
    } else if (type.size > 0) {
      this.fill(slot, type.size * STEP[type.elem.kind]);
    }
  }

  // Checks an index and leaves where the element is, for loadElement and storeElement.
  pushElement(node) {
    const outer = this.range;
    this.range = node.parts?.target ?? node.range;
    const { type, slot } = this.variable(node.name);
    const index = this.temp('index', F64);
    this.visit(node.index);
    this.emit(OP.local_tee, unsigned(index));
    this.pushNumber(-1);
    this.emit(OP.f64_gt);
    this.getLocal(index);
    this.pushNumber(type.size || -1); // -0.5 rounds to 0, which an empty array does not have
    this.emit(OP.f64_lt, OP.i32_and, OP.i32_eqz);
    this.open(OP.if);
    this.pushPlace({ name: node.name, size: type.size });
    this.getLocal(index);
    this.call('fail_index');
    this.emit(OP.unreachable);
    this.close();

    this.getLocal(index);
    this.emit(OP.i32_trunc_f64_s);
    if (type.elem.kind === 'double') {
      this.emit(OP.i32_const, signed(3), OP.i32_shl);
    } else {
      this.emit(OP.i32_const, signed(slot.offset), OP.i32_add);
    }
    this.addBase(slot.region);
    this.range = outer;
    return { type: type.elem, offset: slot.offset };
  }

  loadElement({ type, offset }) {
    this.emit(type.kind === 'double' ? [...OP.f64_load, ...unsigned(offset)] : OP.table_get);
  }

  storeElement({ type, offset }) {
    this.emit(type.kind === 'double' ? [...OP.f64_store, ...unsigned(offset)] : OP.table_set);
  }

  isString(node) {
    return this.analysis.types.get(node).kind === 'string';
  }

  // --- Emitting --------------------------------------------------------------------------

  emit(...parts) {
    if (this.marks.at(-1)?.range !== this.range) this.marks.push({ start: this.code.length, range: this.range });
    for (const part of parts) {
      for (const byte of part) this.code.push(byte);
    }
  }

  // Opens a block and returns its number, for jump.
  open(op, result = NOTHING) {
    this.emit(op, [result]);
    this.depth++;
    return this.depth;
  }

  close() {
    this.emit(OP.end);
    this.depth--;
  }

  jump(block) {
    this.emit(OP.br, unsigned(this.depth - block));
  }

  emitStep() {
    this.emit(OP.global_get, unsigned(this.globalIndex(WAITING)));
    this.open(OP.if);
    this.call('count_step');
    this.close();
  }

  call(id) {
    this.emit(OP.call, unsigned(this.functionIndex.get(id)));
  }

  pushNumber(value) {
    this.emit(OP.f64_const, float64(value));
  }

  pushText(value) {
    this.emit(OP.global_get, unsigned(this.texts.get(value)));
  }

  pushZero(type) {
    if (type.kind === 'string') this.pushText('');
    else this.pushNumber(0);
  }

  pushPlace(details) {
    this.places.push({ line: this.line, ...details });
    this.emit(OP.i32_const, signed(this.places.length - 1));
  }

  getLocal(index) {
    this.emit(OP.local_get, unsigned(index));
  }

  setLocal(index) {
    this.emit(OP.local_set, unsigned(index));
  }

  addLocal(type, id = `zmm.${this.names.length}`, range = null) {
    this.locals.push(type);
    this.names.push({ name: id, range });
    return this.paramCount + this.locals.length - 1;
  }

  // A local for a value that is used up before the same hint is needed again.
  temp(hint, type) {
    if (!this.temps.has(hint)) this.temps.set(hint, this.addLocal(type, `zmm.${hint}`));
    return this.temps.get(hint);
  }

  globalIndex(position) {
    return this.texts.size + position;
  }

  // The encoded index of a function type.
  signature(params, results) {
    const type = functionType(params, results);
    const key = type.join();
    if (!this.signatures.has(key)) this.signatures.set(key, { type, index: this.signatures.size });
    return unsigned(this.signatures.get(key).index);
  }
}

// Only a function that is never called can have an array as a parameter, so any type will do.
function valueType({ kind }) {
  return VALUE_TYPE[kind] ?? F64;
}

/** Compiles a program to WebAssembly, for runWasm in wasm-runtime.js. */
export function compileToWasm(source) {
  const { diagnostics, output } = compileWith(source, (ast, analysis) => new WasmGenerator(analysis).visit_ProgramNode(ast));
  return { wasm: output, diagnostics };
}
