import type { editor } from 'monaco-editor';
import dracula from './dracula.json';
import githubDark from './github-dark.json';
import githubLight from './github-light.json';
import monokai from './monokai.json';
import nightOwl from './night-owl.json';
import solarizedDark from './solarized-dark.json';
import solarizedLight from './solarized-light.json';
import zStudio from './z-studio.json';

interface Theme {
  id: string;
  name: string;
  background: string;
  data?: editor.IStandaloneThemeData; // Monaco brings the others
}

const custom = (data: object) => data as editor.IStandaloneThemeData;

export const THEMES: Theme[] = [
  { id: 'z-studio', name: 'Z Studio', background: '#171d30', data: custom(zStudio) },
  { id: 'dracula', name: 'Dracula', background: '#282a36', data: custom(dracula) },
  { id: 'vs-dark', name: 'Dark', background: '#1e1e1e' },
  { id: 'vs-light', name: 'Light', background: '#ffffff' },
  { id: 'hc-black', name: 'High Contrast', background: '#000000' },
  { id: 'monokai', name: 'Monokai', background: '#272822', data: custom(monokai) },
  { id: 'solarized-dark', name: 'Solarized Dark', background: '#002b36', data: custom(solarizedDark) },
  { id: 'solarized-light', name: 'Solarized Light', background: '#fdf6e3', data: custom(solarizedLight) },
  { id: 'github-dark', name: 'GitHub Dark', background: '#0d1117', data: custom(githubDark) },
  { id: 'github-light', name: 'GitHub Light', background: '#ffffff', data: custom(githubLight) },
  { id: 'night-owl', name: 'Night Owl', background: '#011627', data: custom(nightOwl) },
];
