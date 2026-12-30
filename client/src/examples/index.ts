import list from './examples.json';

export interface Example {
  id: string;
  name: string;
  about: string;
  input?: string;
  code: string;
}

const sources = import.meta.glob<string>('./*.zmm', { query: '?raw', import: 'default', eager: true });

export const EXAMPLES: Example[] = list.map(example => ({ ...example, code: sources[`./${example.id}.zmm`] }));
