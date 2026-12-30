import { TokenType } from './token.js';
import { ArrayLiteralNode, AssignmentNode, FunctionNode } from './ast.js';
import { analyzeOrThrow } from './analyzer.js';

const C_TYPE = { double: 'double', string: 'const char *' };
const ZERO = { double: '0.0', string: '""' };

const OPERATORS = {
  [TokenType.PLUS]: '+', [TokenType.MINUS]: '-', [TokenType.ASTERISK]: '*', [TokenType.SLASH]: '/',
  [TokenType.EQEQ]: '==', [TokenType.NOTEQ]: '!=', [TokenType.LT]: '<', [TokenType.GT]: '>',
  [TokenType.LTEQ]: '<=', [TokenType.GTEQ]: '>=', [TokenType.AND]: '&&', [TokenType.OR]: '||',
  [TokenType.BITAND]: '&', [TokenType.BITOR]: '|', [TokenType.BITXOR]: '^'
};

// Mirrors the runtime in llvm.js, so both outputs behave the same.
const RUNTIME = `#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* ---- Z-- runtime ---- */
static const char *zmm_number_format(double x) {
    if (isnan(x)) return "nan";
    if (x > -1e15 && x < 1e15 && (double)(long long)x == x) return "%.0f";
    return "%.10g";
}

static inline void zmm_print_number(double x) {
    printf(zmm_number_format(x), x + 0.0);
    putchar('\\n');
}

static inline void zmm_print_string(const char *s) {
    printf("%s\\n", s);
}

static void *zmm_alloc(size_t size) {
    void *ptr = malloc(size);
    if (!ptr) {
        fprintf(stderr, "Runtime error: out of memory\\n");
        exit(1);
    }
    return ptr;
}

static inline const char *zmm_number_to_string(double x) {
    char *buf = zmm_alloc(32);
    snprintf(buf, 32, zmm_number_format(x), x + 0.0);
    return buf;
}

static inline const char *zmm_concat(const char *a, const char *b) {
    size_t length = strlen(a);
    char *buf = zmm_alloc(length + strlen(b) + 1);
    strcpy(buf, a);
    strcpy(buf + length, b);
    return buf;
}

static inline long long zmm_int(double x) {
    if (isnan(x)) return 0;
    if (x >= 9223372036854775807.0) return 9223372036854775807LL;
    if (x <= -9223372036854775808.0) return -9223372036854775807LL - 1;
    return (long long)x;
}

static inline int zmm_index(double index, int size, int line, const char *name) {
    if (index > -1.0 && index < size) return (int)index;
    fprintf(stderr, "Runtime error at line %d: index %.10g is out of bounds for %s (size %d)\\n",
            line, index, name, size);
    exit(1);
}

static void zmm_check_input(int read, int line, const char *name) {
    if (read == 1) return;
    fprintf(stderr, "Runtime error at line %d: input(%s) %s\\n", line, name,
            read == 0 ? "expected a number" : "has no input left to read");
    exit(1);
}

static inline double zmm_read_number(int line, const char *name) {
    double value = 0.0;
    zmm_check_input(scanf("%lf", &value), line, name);
    return value;
}

static inline const char *zmm_read_string(int line, const char *name) {
    char *buf = zmm_alloc(1024);
    zmm_check_input(scanf(" %1023[^\\n]", buf), line, name);
    return buf;
}
/* ---- end of runtime ---- */`;

const quote = value => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

class CodeGenerator {
  constructor(analysis = null) {
    this.analysis = analysis;
    this.header = [RUNTIME];
    this.code = [];
    this.indent = 0;
    this.fn = null;
    this.line = 1;
  }

  visit(node) {
    const method = this[`visit_${node?.constructor?.name}`];
    if (!method) throw new Error(`No C visitor for ${node?.constructor?.name || 'unknown node'}`);
    const previous = this.line;
    if (node.loc) this.line = node.loc.line;
    const result = method.call(this, node);
    this.line = previous;
    return result;
  }

  emit(line) {
    this.code.push('    '.repeat(this.indent) + line);
  }

  block(statements) {
    this.indent++;
    statements.forEach(s => this.visit(s));
    this.indent--;
  }

  // --- Program structure -----------------------------------------------------

  visit_ProgramNode(node) {
    this.analysis ||= analyzeOrThrow(node);
    const functions = [...this.analysis.functions.values()];

    for (const { name, type } of this.analysis.globals.values()) this.emit(this.declaration(name, type));
    for (const fn of functions) this.emit(`${this.signature(fn)};`);
    this.emit('');

    for (const fn of functions) {
      this.fn = fn;
      this.emit(`${this.signature(fn)} {`);
      this.indent++;
      for (const { name, type } of fn.locals.values()) {
        if (!fn.params.some(p => p.name === name)) this.emit(this.declaration(name, type));
      }
      this.indent--;
      this.block(fn.node.body);
      this.indent++;
      this.emit(`return ${ZERO[fn.returnType.kind]};`);
      this.indent--;
      this.emit('}');
      this.emit('');
    }

    this.fn = null;
    this.emit('int main(void) {');
    this.block(node.statements.filter(s => !(s instanceof FunctionNode)));
    this.emit('    return 0;');
    this.emit('}');
  }

  signature(fn) {
    const params = fn.params.map(p => `${C_TYPE[p.type.kind]} var_${p.name}`).join(', ');
    return `${C_TYPE[fn.returnType.kind]} fn_${fn.name}(${params || 'void'})`;
  }

  declaration(name, type) {
    if (type.kind !== 'array') return `${C_TYPE[type.kind]} var_${name} = ${ZERO[type.kind]};`;
    const size = Math.max(type.size, 1); // C has no empty arrays
    const values = type.elem.kind === 'string' ? Array(size).fill('""').join(', ') : '0.0';
    return `${C_TYPE[type.elem.kind]} var_${name}[${size}] = { ${values} };`;
  }

  // --- Statements ------------------------------------------------------------

  visit_LetNode(node) {
    if (node.expr) {
      this.assign(node);
      return;
    }
    const { type } = this.analysis.lookup(node.name, this.fn);
    this.emit(`var_${node.name} = ${ZERO[type.kind]};`);
  }

  visit_AssignmentNode(node) {
    this.assign(node);
  }

  assign(node) {
    if (!(node.expr instanceof ArrayLiteralNode)) {
      this.emit(`${this.assignment(node)};`);
      return;
    }
    // Go through a temporary, since elements may read the array being replaced.
    const { elements } = node.expr;
    if (elements.length === 0) return;
    const { type } = this.analysis.lookup(node.name, this.fn);
    this.emit('{');
    this.emit(`    ${C_TYPE[type.elem.kind]} values[] = { ${elements.map(e => this.visit(e)).join(', ')} };`);
    this.emit(`    memcpy(var_${node.name}, values, sizeof values);`);
    this.emit('}');
  }

  assignment(node) {
    return `var_${node.name} = ${this.visit(node.expr)}`;
  }

  visit_ArrayAssignmentNode(node) {
    const target = this.element(node);
    const value = this.visit(node.expr);
    if (!node.op) {
      this.emit(`${target} = ${value};`);
      return;
    }
    const { elem } = this.analysis.lookup(node.name, this.fn).type;
    this.emit('{');
    this.emit(`    ${C_TYPE[elem.kind]} *slot = &${target};`);
    this.emit(`    *slot = ${this.operate(node.op.tokenKind, ['*slot', elem], [value, this.analysis.types.get(node.expr)])};`);
    this.emit('}');
  }

  visit_PrintNode(node) {
    const kind = this.analysis.types.get(node.expr).kind;
    this.emit(`${kind === 'string' ? 'zmm_print_string' : 'zmm_print_number'}(${this.visit(node.expr)});`);
  }

  visit_InputNode(node) {
    const { type } = this.analysis.lookup(node.name, this.fn);
    const reader = type.kind === 'string' ? 'zmm_read_string' : 'zmm_read_number';
    this.emit(`var_${node.name} = ${reader}(${this.line}, "${node.name}");`);
  }

  visit_ExpressionStatementNode(node) {
    this.emit(`(void)${this.visit(node.expr)};`);
  }

  visit_IfNode(node) {
    this.emit(`if (${this.visit(node.condition)}) {`);
    this.block(node.then_block);
    if (node.else_block) {
      this.emit('} else {');
      this.block(node.else_block);
    }
    this.emit('}');
  }

  visit_WhileNode(node) {
    this.emit(`while (${this.visit(node.condition)}) {`);
    this.block(node.body);
    this.emit('}');
  }

  visit_ForNode(node) {
    this.visit(node.init);
    const step = node.increment instanceof AssignmentNode
      ? this.assignment(node.increment)
      : this.visit(node.increment);
    this.emit(`for (; ${this.visit(node.condition)}; ${step}) {`);
    this.block(node.body);
    this.emit('}');
  }

  visit_BreakNode() {
    this.emit('break;');
  }

  visit_ContinueNode() {
    this.emit('continue;');
  }

  visit_ReturnNode(node) {
    this.emit(`return ${node.expr ? this.visit(node.expr) : ZERO[this.fn.returnType.kind]};`);
  }

  // --- Expressions: each returns C source -------------------------------------

  visit_NumberNode(node) {
    // Always spell numbers as doubles, or C would do integer division.
    const digits = String(node.value);
    return /[.e]/.test(digits) ? digits : `${digits}.0`;
  }

  visit_BooleanNode(node) {
    return node.value ? '1.0' : '0.0';
  }

  visit_StringNode(node) {
    return quote(node.value);
  }

  visit_VarNode(node) {
    return `var_${node.name}`;
  }

  visit_ArrayAccessNode(node) {
    return this.element(node);
  }

  element(node) {
    const { type } = this.analysis.lookup(node.name, this.fn);
    return `var_${node.name}[zmm_index(${this.visit(node.index)}, ${type.size}, ${this.line}, "${node.name}")]`;
  }

  visit_CallNode(node) {
    return `fn_${node.name}(${node.args.map(arg => this.visit(arg)).join(', ')})`;
  }

  visit_BinOpNode(node) {
    const operand = child => [this.visit(child), this.analysis.types.get(child)];
    return this.operate(node.op.tokenKind, operand(node.left), operand(node.right));
  }

  operate(kind, [left, leftType], [right, rightType]) {
    const op = OPERATORS[kind];
    if (leftType.kind === 'string' || rightType.kind === 'string') {
      if (kind !== TokenType.PLUS) return `(double)(strcmp(${left}, ${right}) ${op} 0)`;
      const text = (value, type) => type.kind === 'string' ? value : `zmm_number_to_string(${value})`;
      return `zmm_concat(${text(left, leftType)}, ${text(right, rightType)})`;
    }
    if (kind === TokenType.MOD) return `fmod(${left}, ${right})`;
    if ([TokenType.BITAND, TokenType.BITOR, TokenType.BITXOR].includes(kind)) {
      return `(double)(zmm_int(${left}) ${op} zmm_int(${right}))`;
    }
    if ([TokenType.PLUS, TokenType.MINUS, TokenType.ASTERISK, TokenType.SLASH].includes(kind)) {
      return `(${left} ${op} ${right})`;
    }
    return `(double)(${left} ${op} ${right})`;
  }

  visit_UnaryOpNode(node) {
    const value = this.visit(node.expr);
    if (node.op.tokenKind === TokenType.MINUS) return `(0.0 - ${value})`;
    if (node.op.tokenKind === TokenType.NOT) return `(double)(${value} == 0.0)`;
    return value;
  }

  visit_PrefixOpNode(node) {
    return `(${node.op.tokenText}${this.visit(node.expr)})`;
  }

  visit_PostfixOpNode(node) {
    return `(${this.visit(node.expr)}${node.op.tokenText})`;
  }

  generate() {
    return [...this.header, '', ...this.code].join('\n');
  }
}

export { CodeGenerator };
