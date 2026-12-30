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

const startsWord = (text: string, word: string) => (` ${text}`).includes(` ${word}`);

function score({ page, heading, text }: Section, words: string[]): number {
  const [title, head, body] = [page.title, heading, text].map(part => part.toLowerCase());
  let total = 0;
  for (const word of words) {
    const points = (startsWord(title, word) ? (heading ? 4 : 12) : 0) + (startsWord(head, word) ? 10 : head.includes(word) ? 5 : 0)
      + (startsWord(body, word) ? 2 : body.includes(word) ? 1 : 0);
    if (points === 0) return 0; // every word has to be there
    total += points;
  }
  return total;
}

export function search(query: string): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  index ??= PAGES.flatMap(sectionsOf);
  return index
    .map(section => ({ section, points: score(section, words) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points)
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
