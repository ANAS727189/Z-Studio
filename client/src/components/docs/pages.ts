import { marked, type Token, type Tokens } from 'marked';

// The sidebar, in order. Each slug is a file in src/docs.
const GROUPS = {
  'Getting started': ['introduction', 'first-program', 'run-locally'],
  'The language': [
    'syntax', 'variables', 'numbers', 'strings', 'arrays', 'operators', 'conditions', 'loops',
    'functions', 'input-and-output', 'errors',
  ],
  'Reference': ['cheat-sheet', 'limits', 'examples'],
  'The editor': ['editor', 'compiler-panel', 'sharing', 'other-languages'],
  'How it works': [
    'compiler', 'lexer-and-parser', 'types-and-scopes', 'code-generation', 'running-in-the-browser',
    'server', 'project-structure',
  ],
};

const FIRST = 'introduction';

export interface Heading {
  id: string;
  text: string;
  depth: number;
}

export interface DocsPage {
  slug: string;
  path: string;
  group: string;
  title: string;
  description: string;
  body: Token[]; // everything after the description
  headings: Heading[];
}

const files = import.meta.glob<string>('../../docs/*.md', { query: '?raw', import: 'default', eager: true });

export const headingId = (text: string) =>
  text.toLowerCase().replaceAll(' ', '-').replace(/[^a-z0-9-]/g, '');

// The text a reader sees, without the marks around it.
export function plainText(tokens: Token[]): string {
  return tokens.map(token => {
    if (token.type === 'space') return ' ';
    if (token.type === 'table') {
      const { header, rows } = token as Tokens.Table;
      return [header, ...rows].flat().map(cell => plainText(cell.tokens)).join(' ');
    }
    if (token.type === 'list') return (token as Tokens.List).items.map(item => plainText(item.tokens)).join(' ');
    return 'tokens' in token && token.tokens ? plainText(token.tokens) : 'text' in token ? decodeEntities(token.text) : '';
  }).join('');
}

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };

// marked leaves entities in text for HTML to resolve. React shows text as it is.
export const decodeEntities = (text: string) => text.replace(/&(?:amp|lt|gt|quot|#39);/g, entity => ENTITIES[entity]);

function readPage(slug: string, group: string): DocsPage {
  const [title, description, ...body] = marked.lexer(files[`../../docs/${slug}.md`]).filter(token => token.type !== 'space');
  return {
    slug,
    group,
    path: slug === FIRST ? '/docs' : `/docs/${slug}`,
    title: plainText([title]),
    description: plainText([description]),
    body,
    headings: body
      .filter(token => token.type === 'heading')
      .map(token => ({ text: plainText([token]), depth: (token as Tokens.Heading).depth }))
      .map(heading => ({ ...heading, id: headingId(heading.text) })),
  };
}

export const PAGES = Object.entries(GROUPS).flatMap(([group, slugs]) => slugs.map(slug => readPage(slug, group)));
export const GROUP_NAMES = Object.keys(GROUPS);

export const findPage = (slug = FIRST) => PAGES.find(page => page.slug === slug);
