import fs from 'fs';
import { compile } from '../src/compile.js';
import { compileToWasm } from '../src/wasm.js';
import { compileToWat } from '../src/wasm-wat.js';
import { LLI, run, wrap } from './helpers.js';

// The pages of the docs on the site. The site only understands part of Markdown, and every
// program, error message and piece of compiler output on them has to be real.
const client = new URL('../../client/', import.meta.url);

const SLUGS = [
  'introduction', 'first-program', 'run-locally',
  'syntax', 'variables', 'numbers', 'strings', 'arrays', 'operators', 'conditions', 'loops', 'functions',
  'input-and-output', 'errors',
  'cheat-sheet', 'limits', 'examples',
  'editor', 'compiler-panel', 'sharing', 'other-languages',
  'compiler', 'lexer-and-parser', 'types-and-scopes', 'code-generation', 'running-in-the-browser', 'server',
  'project-structure',
];
const LANGUAGES = ['zmm', 'output', 'bash', 'c', 'llvm', 'wasm', 'js', 'json', 'text'];
const ROUTES = ['/', '/z-studio/code-editor'];

// What fragments may use without declaring it.
const CONTEXT = {
  x: 'let x = 1', y: 'let y = 2', n: 'let n = 3', i: 'let i = 0', age: 'let age = 20', total: 'let total = 0',
  score: 'let score = 80', name: 'let name = "Ada"', values: 'let values = [1, 2, 3]',
};

const file = slug => new URL(`src/docs/${slug}.md`, client);
const slugOf = heading => heading.toLowerCase().replace(/ /g, '-').replace(/[^a-z0-9-]/g, '');
const unescape = text => text.replace(/\\\|/g, '|');

// Splits a page into fenced blocks and the lines around them.
function read(slug) {
  const lines = fs.readFileSync(file(slug), 'utf8').split('\n');
  const blocks = [];
  const prose = []; // { text, line }
  let open = null;
  lines.forEach((text, i) => {
    const line = i + 1;
    if (open && text === '```') {
      open.code = open.lines.join('\n');
      open.end = line;
      open = null;
    } else if (open) {
      open.lines.push(text);
    } else if (/^\s*(```|~~~)/.test(text)) {
      const [, lang, info] = text.match(/^```([a-z]+)(.*)$/) ?? [null, text, ''];
      open = { slug, lang, info: info.trim(), line, lines: [] };
      blocks.push(open);
    } else {
      prose.push({ text, line });
    }
  });
  if (open) throw new Error(`${slug}.md:${open.line} has a block that is never closed`);
  const headings = prose.filter(({ text }) => /^#/.test(text)).map(({ text }) => text.replace(/^#+ /, ''));
  return { slug, lines, blocks, prose, headings };
}

const pages = SLUGS.filter(slug => fs.existsSync(file(slug))).map(read);
const page = slug => pages.find(p => p.slug === slug) ?? { slug, prose: [], blocks: [], headings: [] };
const at = ({ slug, line }) => `${slug}.md:${line}`;

const zmm = pages.flatMap(({ blocks }) => blocks.flatMap((block, i) => {
  if (block.lang !== 'zmm') return [];
  const next = blocks[i + 1];
  const isNext = next?.lang === 'output' && next.line - block.end <= 2;
  return [{ ...block, output: isNext ? next.code : null }];
}));
const isProgram = ({ code }) => /^start\b/.test(code);
const programs = zmm.filter(isProgram);
const fragments = zmm.filter(block => !isProgram(block));

// Cells of the tables on a page that start with the given header.
function tableRows({ prose }, header) {
  const rows = [];
  let isInside = false;
  for (const { text, line } of prose) {
    if (!text.startsWith('|')) isInside = false;
    else if (text.startsWith(`| ${header} |`)) isInside = true;
    else if (isInside && !/^\|[-| :]+$/.test(text)) {
      rows.push({ line, cells: text.slice(1, -1).split(/(?<!\\)\|/).map(cell => unescape(cell.trim())) });
    }
  }
  return rows;
}
const inCode = cell => cell.match(/^`` ?(.*?) ?``$|^`(.*)`$/)?.slice(1).find(Boolean);

test('every page exists, and there are no others', () => {
  expect(fs.readdirSync(new URL('src/docs/', client)).filter(name => name.endsWith('.md')).sort())
    .toEqual(SLUGS.map(slug => `${slug}.md`).sort());
});

// A broken pattern above would make the tests below pass by finding nothing.
test('enough of everything was found', () => {
  expect(programs.length).toBeGreaterThan(80);
  expect(programs.filter(p => p.output !== null).length).toBeGreaterThan(70);
  expect(programs.filter(p => p.info.includes('error')).length).toBeGreaterThan(10);
  expect(programs.filter(p => p.info.includes('input=')).length).toBeGreaterThan(5);
  expect(fragments.length).toBeGreaterThan(10);
});

describe.each(pages.map(p => [p.slug, p]))('structure of %s', (slug, { lines, blocks, prose, headings }) => {
  test('starts with a title and one sentence', () => {
    expect(lines[0]).toMatch(/^# [A-Z][^.`*]*$/);
    expect(lines[1]).toBe('');
    expect(lines[2]).toMatch(/^[A-Z][^#|>].*\.$/);
    expect(lines[2]).not.toMatch(/\. [A-Z]/);
    expect(lines[3]).toBe('');
    expect(lines.at(-1)).toBe('');
  });

  test('has sections with their own names', () => {
    expect(prose.filter(({ text }) => /^# /.test(text))).toHaveLength(1);
    expect(prose.filter(({ text }) => /^## /.test(text)).length).toBeGreaterThan(1);
    const slugs = headings.map(slugOf);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  test('uses only what the site can show', () => {
    let headingLevel = 1;
    for (const { text, line } of prose) {
      const where = `${slug}.md:${line} ${text}`;
      const plain = text.replace(/``.*?``|`[^`]*`/g, 'code');
      const heading = text.match(/^(#+)(.*)$/);
      if (heading) {
        expect(heading[1].length, where).toBeLessThanOrEqual(Math.min(3, headingLevel + 1));
        expect(heading[2], where).toMatch(/^ [^\d\s]/);
        headingLevel = heading[1].length;
      }
      expect(plain, where).not.toMatch(/<[a-z/!]|&[a-z]+;/i); // HTML
      expect(plain, where).not.toMatch(/^\s*([-*_])( ?\1){2,}\s*$|^=+$/); // rules
      expect(plain, where).not.toMatch(/\p{Extended_Pictographic}|\u2014/u); // emoji and em dashes
      expect(plain, where).not.toMatch(/\[[^\]]*\]\[|^\[[^\]]*\]:|\[\^/); // reference links and footnotes
      expect(plain, where).not.toMatch(/~~|^\s*[-*] \[[ x]\]|^\s*[*+] /);
      expect(plain, where).not.toMatch(/\t|\s$/);
      expect(text.match(/^ */)[0].length, where).toBeLessThanOrEqual(3); // one nested level
      if (/\[!/.test(plain)) expect(plain, where).toMatch(/^> \[!(NOTE|TIP|WARNING)\]$/);
      expect((text.replace(/``/g, '').match(/`/g) ?? []).length % 2, where).toBe(0);
    }
    for (const block of blocks) {
      expect(LANGUAGES, at(block)).toContain(block.lang);
      const info = block.lang === 'zmm' ? /^(error|fragment)?( ?input="[^"]*")?$/ : /^(title="[^"]+")?$/;
      expect(block.info, at(block)).toMatch(info);
      expect(block.code.trim(), at(block)).not.toBe('');
    }
  });

  test('tables have the same number of cells in every row', () => {
    prose.forEach(({ text, line }, i) => {
      if (!text.startsWith('|')) return;
      const count = row => row.match(/(?<!\\)\|/g).length;
      expect(text, `${slug}.md:${line}`).toMatch(/\|$/);
      const above = prose[i - 1];
      if (above?.text.startsWith('|')) expect(count(text), `${slug}.md:${line}`).toBe(count(above.text));
      else expect(prose[i + 1].text, `${slug}.md:${line}`).toMatch(/^\|( ?:?-+:? ?\|)+$/);
    });
  });

  test('output follows a program', () => {
    blocks.forEach((block, i) => {
      if (block.lang !== 'output') return;
      expect(blocks[i - 1]?.lang, at(block)).toBe('zmm');
      expect(block.line - blocks[i - 1].end, at(block)).toBeLessThanOrEqual(2);
      expect(isProgram(blocks[i - 1]), at(block)).toBe(true);
    });
  });
});

describe('links and images', () => {
  const links = pages.flatMap(({ slug, prose }) => prose.flatMap(({ text, line }) =>
    [...text.replace(/`[^`]*`/g, code => code.replace(/[[\]]/g, '')).matchAll(/(!?)\[([^\]]*)\]\(([^)]*)\)/g)]
      .map(([, bang, label, target]) => ({ slug, line, isImage: bang === '!', label, target }))));

  test('were found', () => {
    expect(links.filter(l => !l.isImage).length).toBeGreaterThan(60);
    expect(links.filter(l => l.isImage).length).toBeGreaterThan(1);
  });

  test('all of them lead somewhere', () => {
    for (const { slug, line, isImage, label, target } of links) {
      const where = `${slug}.md:${line} ${target}`;
      expect(label, where).not.toBe('');
      if (isImage) {
        expect(target, where).toMatch(/^\/[\w.-]+$/);
        expect(fs.existsSync(new URL(`public${target}`, client)), where).toBe(true);
      } else if (target.startsWith('/docs/')) {
        const [to, anchor] = target.slice('/docs/'.length).split('#');
        expect(SLUGS, where).toContain(to);
        if (anchor !== undefined) expect(page(to).headings.map(slugOf), where).toContain(anchor);
      } else if (!target.startsWith('https://')) {
        expect(ROUTES, where).toContain(target);
      }
    }
  });

  test('every page is linked from another one', () => {
    for (const slug of SLUGS.slice(1)) { // the first one is where the docs open
      const sources = links.filter(l => l.slug !== slug && l.target.split('#')[0] === `/docs/${slug}`);
      expect(sources.length, slug).toBeGreaterThan(0);
    }
  });
});

// What the output box shows, and copies: the output, an empty line, and the error.
function shown(source, stdin, backend) {
  const { stage, errors, stdout, stderr } = run(source, { stdin, backend });
  const error = stage === 'compile' ? errors : stderr;
  return { error, text: [stdout.trimEnd(), error.trimEnd()].filter(Boolean).join('\n\n') };
}

// A browser reports these, but lli is ended by the operating system. The server explains that.
const LIMITS = /too many function calls inside each other|out of memory/;

describe.each([['wasm', true], ['llvm', LLI]])('programs with the %s backend', (backend, enabled) => {
  test.skipIf(!enabled).each(programs.map(p => [at(p), p]))('%s', (_where, { code, info, output }) => {
    if (backend === 'llvm' && LIMITS.test(output)) return;
    const stdin = (info.match(/input="([^"]*)"/)?.[1] ?? '').replace(/\\n/g, '\n');
    const { error, text } = shown(`${code}\n`, stdin, backend);
    if (info.startsWith('error')) {
      expect(error).not.toBe('');
      expect(output).not.toBeNull();
    } else {
      expect(error).toBe('');
    }
    if (output !== null) expect(text).toBe(output.trimEnd());
  });
});

// Declares the names that a fragment uses, if they are in CONTEXT.
function inContext(code) {
  const { diagnostics } = compile(wrap(code));
  const missing = diagnostics.map(d => d.message.match(/^Undefined variable: (\w+)/)?.[1]).filter(Boolean);
  const context = [...new Set(missing)].flatMap(name => CONTEXT[name] ?? []);
  return wrap([...context, code].join('\n'));
}

test.each(fragments.map(f => [at(f), f]))('fragment %s compiles', (_where, { code, info }) => {
  const { diagnostics } = compile(inContext(code));
  if (info === 'fragment') expect(diagnostics, 'does not need the word fragment').not.toEqual([]);
  else expect(diagnostics).toEqual([]);
});

describe('the errors page', () => {
  const rows = tableRows(page('errors'), 'Message');

  test('has the messages', () => expect(rows.length).toBeGreaterThan(40));

  // Code is on one line, with ; between lines, and shows its message without the line.
  test.each(rows.map(row => [row.line, row.cells]))('line %s', (_line, [message, code]) => {
    const source = inCode(code);
    // Messages about start and end need a program without the usual ones around it.
    const { diagnostics } = compile(message.includes('Program must') || message.includes('after end') ? source : wrap(source));
    expect(diagnostics.map(d => d.message)).toContain(inCode(message));
  });

  const notes = tableRows(page('errors'), 'Note').map(({ cells }) => inCode(cells[0]));

  test('has notes that the editor or the server can give', () => {
    const sources = ['client/src/utils', 'client/src/hooks', 'client/src/workers', 'client/src/components/Layout', 'server/src/services', 'server/src/routes', 'server/src/schema']
      .flatMap(dir => fs.readdirSync(new URL(`../../${dir}/`, import.meta.url)).map(name => new URL(`../../${dir}/${name}`, import.meta.url)))
      .map(path => fs.readFileSync(path, 'utf8')).join('\n');
    expect(notes.length).toBeGreaterThan(5);
    for (const note of notes) expect(sources).toContain(note);
  });
});

test('the examples are the ones in the editor', () => {
  const examples = JSON.parse(fs.readFileSync(new URL('src/examples/examples.json', client), 'utf8'));
  expect(examples.length).toBeGreaterThan(5);
  const onPage = programs.filter(p => p.slug === 'examples');
  for (const { id, input } of examples) {
    const code = fs.readFileSync(new URL(`src/examples/${id}.zmm`, client), 'utf8').trimEnd();
    const block = onPage.find(p => p.code === code);
    expect(block, id).toBeDefined();
    expect(block.info, id).toBe(input ? `input="${input}"` : '');
  }
});

describe('compiler output', () => {
  // Each page follows the first program on it.
  const outputs = slug => {
    const { code } = programs.find(p => p.slug === slug);
    const { tokens, ir, c } = compile(`${code}\n`);
    return { tokens, llvm: ir, c, wasm: compileToWat(`${code}\n`).wat };
  };
  const tidy = text => text.split('\n').map(line => line.trim()).filter(Boolean).join('\n');

  test.each(['c', 'llvm', 'wasm'])('%s on the code generation page is real', lang => {
    const blocks = page('code-generation').blocks.filter(b => b.lang === lang);
    expect(blocks.length).toBeGreaterThan(0);
    const real = `\n${tidy(outputs('code-generation')[lang])}\n`;
    for (const block of blocks) expect(real, at(block)).toContain(`\n${tidy(block.code)}\n`);
  });

  test('the size of the module is real', () => {
    const { code } = programs.find(p => p.slug === 'code-generation');
    expect(page('code-generation').lines.join(' ')).toContain(`${compileToWasm(code).wasm.length} bytes`);
  });

  test('the token table is real', () => {
    const rows = tableRows(page('lexer-and-parser'), 'Token');
    const real = outputs('lexer-and-parser').tokens.filter(t => t.type !== 'NEWLINE').map(t => [t.type, t.text, `${t.line}`]);
    expect(rows.length).toBeGreaterThan(5);
    const found = rows.map(({ cells: [type, text, line] }) => [inCode(type), inCode(text), line]);
    expect(real.slice(0, found.length)).toEqual(found);
  });
});
