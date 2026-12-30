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
}

const STORAGE_KEY = 'z-studio:editor';

const DEFAULT_SETTINGS: EditorSettings = {
  theme: 'dracula',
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

export function uniqueFileName(language: LanguageKey, files: Workspace['files']): string {
  const { extension } = LANGUAGES[language];
  let name = `main.${extension}`;
  for (let i = 1; name in files; i++) name = `main-${i}.${extension}`;
  return name;
}

export function addFile({ files }: Workspace, language: LanguageKey): Workspace {
  const name = uniqueFileName(language, files);
  return { files: { ...files, [name]: newFile(language) }, activeFile: name };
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
  if (!name || name in workspace.files) return workspace;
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

export function loadEditor(): Stored {
  const fallback: Stored = {
    workspace: addFile({ files: {}, activeFile: '' }, 'zmm'),
    input: '',
    settings: DEFAULT_SETTINGS,
  };
  try {
    const stored: Stored | null = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!stored) return fallback;
    const { files, activeFile } = stored.workspace;
    const valid = activeFile in files
      && Object.values(files).every(f => typeof f.savedCode === 'string' && f.language in LANGUAGES);
    if (!valid) return fallback;
    return {
      workspace: {
        files: Object.fromEntries(Object.entries(files).map(([name, f]) => [name, { ...f, code: f.savedCode }])),
        activeFile,
      },
      input: typeof stored.input === 'string' ? stored.input : '',
      settings: { ...DEFAULT_SETTINGS, ...stored.settings },
    };
  } catch {
    return fallback; // storage is blocked or its contents are damaged
  }
}

export function storeEditor(state: Stored) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage is full or blocked. The editor still works, it just will not survive a refresh.
  }
}
