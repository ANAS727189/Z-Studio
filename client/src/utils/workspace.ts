import { LANGUAGES, type LanguageKey } from '../lib/languages';

export interface WorkspaceFile {
  code: string;
  savedCode: string; // what comes back after a refresh
  language: LanguageKey;
}

export interface Workspace {
  files: Record<string, WorkspaceFile>;
  activeFile: string;
}

export interface EditorSettings {
  theme: string;
  fontSize: number;
  showMinimap: boolean;
  wordWrap: boolean;
  lineNumbers: boolean;
  isAutoSave: boolean;
}

interface Stored {
  workspace: Workspace;
  input: string;
  settings: EditorSettings;
  version?: number;
}

const STORAGE_KEY = 'z-studio:editor';
const VERSION = 2; // before 2, 'dracula' was stored for everyone who never picked a theme

// The files as this browser tab last read or wrote them, to tell its own changes from another tab's.
let synced: Workspace['files'] = {};

const DEFAULT_SETTINGS: EditorSettings = {
  theme: 'z-studio',
  fontSize: 14,
  showMinimap: false,
  wordWrap: true,
  lineNumbers: true,
  isAutoSave: true,
};

export function newFile(language: LanguageKey): WorkspaceFile {
  const code = LANGUAGES[language].template;
  return { code, savedCode: code, language };
}

export function uniqueFileName(language: LanguageKey, files: object, base = 'main'): string {
  const { extension } = LANGUAGES[language];
  let name = `${base}.${extension}`;
  for (let i = 1; Object.hasOwn(files, name); i++) name = `${base}-${i}.${extension}`;
  return name;
}

export function addFile({ files }: Workspace, language: LanguageKey): Workspace {
  const name = uniqueFileName(language, files);
  return { files: { ...files, [name]: newFile(language) }, activeFile: name };
}

export interface CodeToOpen {
  name: string; // without the extension
  language: LanguageKey;
  code: string;
}

// Opens code from a link or an example in a tab of its own. Nothing already open is replaced,
// and code that is open and unchanged is not opened twice.
export function openCode(workspace: Workspace, { name, language, code }: CodeToOpen, takenNames: string[] = []): Workspace {
  const { files } = workspace;
  const text = code.replace(/\r\n?/g, '\n'); // the editor would change these, and then it would look edited
  const existing = Object.keys(files).find(key => files[key].language === language && files[key].code === text);
  if (existing) return { files, activeFile: existing };

  const taken = { ...files, ...Object.fromEntries(takenNames.map(key => [key, true])) };
  const fileName = uniqueFileName(language, taken, name);
  return { files: { ...files, [fileName]: { code: text, savedCode: text, language } }, activeFile: fileName };
}

export function closeFile(workspace: Workspace, name: string): Workspace {
  const files = { ...workspace.files };
  const { language } = files[name];
  delete files[name];
  const remaining = Object.keys(files);
  if (remaining.length === 0) return addFile({ files, activeFile: '' }, language);
  return { files, activeFile: workspace.activeFile === name ? remaining[0] : workspace.activeFile };
}

export function renameFile(workspace: Workspace, from: string, to: string): Workspace {
  const name = to.trim();
  if (!name || Object.hasOwn(workspace.files, name)) return workspace;
  const entries = Object.entries(workspace.files).map(([key, file]) => [key === from ? name : key, file]);
  return {
    files: Object.fromEntries(entries),
    activeFile: workspace.activeFile === from ? name : workspace.activeFile,
  };
}

// Switching language never throws away code: an untouched template is swapped,
// anything else stays in its tab and the new language opens in another one.
export function switchLanguage(workspace: Workspace, language: LanguageKey): Workspace {
  const { files, activeFile } = workspace;
  const current = files[activeFile];
  if (current.language === language) return workspace;

  const existing = Object.keys(files).find(name => files[name].language === language);
  if (existing) return { files, activeFile: existing };
  if (current.code !== LANGUAGES[current.language].template) return addFile(workspace, language);

  const name = uniqueFileName(language, files);
  const entries = Object.entries(files).map(([key, file]) => (key === activeFile ? [name, newFile(language)] : [key, file]));
  return { files: Object.fromEntries(entries), activeFile: name };
}

const sameFile = (a?: WorkspaceFile, b?: WorkspaceFile) => a?.savedCode === b?.savedCode && a?.language === b?.language;

// Links open in new browser tabs, and all of them share one storage. Only this tab's own changes
// since `base` are written over what is stored, so an old copy never undoes work done in another tab.
export function mergeFiles(
  base: Workspace['files'], mine: Workspace['files'], stored: Workspace['files'], activeFile: string,
): Workspace['files'] {
  const kept = Object.keys(mine).flatMap(name => {
    const changed = !Object.hasOwn(base, name) || !sameFile(base[name], mine[name]);
    if (!changed && Object.hasOwn(stored, name)) return [[name, stored[name]]];
    return changed || name === activeFile ? [[name, mine[name]]] : []; // the rest were closed in another tab
  });
  const added = Object.entries(stored).filter(([name]) => !Object.hasOwn(mine, name) && !Object.hasOwn(base, name));
  return Object.fromEntries([...kept, ...added]);
}

function readStored(): Stored | null {
  try {
    const stored: Stored | null = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!stored) return null;
    const { files, activeFile } = stored.workspace;
    const valid = Object.hasOwn(files, activeFile)
      && Object.values(files).every(f => typeof f.savedCode === 'string' && Object.hasOwn(LANGUAGES, f.language));
    return valid ? stored : null;
  } catch {
    return null; // storage is blocked or its contents are damaged
  }
}

export const storedFileNames = (): string[] => Object.keys(readStored()?.workspace.files ?? {});

export function loadEditor(): Stored {
  const stored = readStored();
  synced = {};
  if (!stored) {
    return { workspace: addFile({ files: {}, activeFile: '' }, 'zmm'), input: '', settings: DEFAULT_SETTINGS };
  }
  const { files, activeFile } = stored.workspace;
  synced = files;
  const settings = { ...DEFAULT_SETTINGS, ...stored.settings };
  if (!stored.version && settings.theme === 'dracula') settings.theme = DEFAULT_SETTINGS.theme;
  return {
    workspace: {
      files: Object.fromEntries(Object.entries(files).map(([name, f]) => [name, { ...f, code: f.savedCode }])),
      activeFile,
    },
    input: typeof stored.input === 'string' ? stored.input : '',
    settings,
  };
}

export function storeEditor(state: Stored) {
  try {
    const { files, activeFile } = state.workspace;
    const merged = mergeFiles(synced, files, readStored()?.workspace.files ?? files, activeFile);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, workspace: { files: merged, activeFile }, version: VERSION }));
    synced = files;
  } catch {
    // Storage is full or blocked. The editor still works, it just will not survive a refresh.
  }
}
