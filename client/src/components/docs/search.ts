import { headingId, PAGES, plainText, type DocsPage } from './pages';

interface Section {
  page: DocsPage;
  heading: string; // empty for the start of the page
  path: string;
  text: string;
}

export interface Hit extends Section {
  before: string;
  match: string;
  after: string;
}

const SHOWN = 12;
const AROUND = 50;

function sectionsOf(page: DocsPage): Section[] {
  const sections: Section[] = [{ page, heading: '', path: page.path, text: `${page.description} ` }];
  for (const token of page.body) {
    if (token.type === 'heading') {
      const heading = plainText([token]);
      sections.push({ page, heading, path: `${page.path}#${headingId(heading)}`, text: '' });
    } else {
      sections.at(-1)!.text += `${plainText([token])} `;
    }
  }
  return sections;
}

let index: Section[] | null = null;

// How much a word counts, at the start of a word in the text and inside one.
const WEIGHTS = {
  pageTitle: { start: 12, inside: 0 },
  titleOfSection: { start: 4, inside: 0 }, // the page's own start should come before its sections
  heading: { start: 10, inside: 5 },
  text: { start: 2, inside: 1 },
};

function points(text: string, word: string, { start, inside }: { start: number; inside: number }) {
  const lower = ` ${text.toLowerCase()}`;
  return lower.includes(` ${word}`) ? start : lower.includes(word) ? inside : 0;
}

function score({ page, heading, text }: Section, words: string[]): number {
  let total = 0;
  for (const word of words) {
    const found = points(page.title, word, heading ? WEIGHTS.titleOfSection : WEIGHTS.pageTitle)
      + points(heading, word, WEIGHTS.heading)
      + points(text, word, WEIGHTS.text);
    if (found === 0) return 0; // every word has to be there
    total += found;
  }
  return total;
}

export function search(query: string): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  index ??= PAGES.flatMap(sectionsOf);
  return index
    .map(section => ({ section, total: score(section, words) }))
    .filter(({ total }) => total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, SHOWN)
    .map(({ section }) => {
      const text = section.text.replace(/\s+/g, ' ').trim();
      const at = Math.max(0, text.toLowerCase().indexOf(words[0]));
      const isFound = text.toLowerCase().startsWith(words[0], at);
      const from = at > AROUND ? text.indexOf(' ', at - AROUND) + 1 : 0;
      const end = at + (isFound ? words[0].length : 0);
      return {
        ...section,
        before: (from > 0 ? '…' : '') + text.slice(Math.min(from, at), at),
        match: text.slice(at, end),
        after: text.slice(end, end + 2 * AROUND),
      };
    });
}
