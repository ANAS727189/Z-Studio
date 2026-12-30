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
  data?: editor.IStandaloneThemeData; // Monaco brings the others
}

const custom = (data: object) => data as editor.IStandaloneThemeData;

export const THEMES: Theme[] = [
  { id: 'z-studio', name: 'Z Studio', data: custom(zStudio) },
  { id: 'dracula', name: 'Dracula', data: custom(dracula) },
  { id: 'vs-dark', name: 'Dark' },
  { id: 'vs-light', name: 'Light' },
  { id: 'hc-black', name: 'High Contrast' },
  { id: 'monokai', name: 'Monokai', data: custom(monokai) },
  { id: 'solarized-dark', name: 'Solarized Dark', data: custom(solarizedDark) },
  { id: 'solarized-light', name: 'Solarized Light', data: custom(solarizedLight) },
  { id: 'github-dark', name: 'GitHub Dark', data: custom(githubDark) },
  { id: 'github-light', name: 'GitHub Light', data: custom(githubLight) },
  { id: 'night-owl', name: 'Night Owl', data: custom(nightOwl) },
];
