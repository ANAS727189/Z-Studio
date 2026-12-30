import {
  addFile, closeFile, loadEditor, mergeFiles, openCode, renameFile, storeEditor, uniqueFileName,
} from '../../client/src/utils/workspace.ts';

const file = (code, language = 'zmm', savedCode = code) => ({ code, savedCode, language });
const mine = { files: { 'main.zmm': file('mine'), 'main.py': file('py', 'python') }, activeFile: 'main.py' };
const shared = { name: 'shared', language: 'zmm', code: 'theirs' };

describe('openCode', () => {
  test('adds a tab beside the existing files', () => {
    const w = openCode(mine, shared);
    expect(w.files).toEqual({ ...mine.files, 'shared.zmm': file('theirs') });
    expect(w.activeFile).toBe('shared.zmm');
  });

  test('never replaces a file with the same name', () => {
    const before = { files: { 'shared.zmm': file('edited'), 'shared-1.zmm': file('also edited') }, activeFile: 'shared.zmm' };
    const w = openCode(before, shared);
    expect(w.files).toEqual({ ...before.files, 'shared-2.zmm': file('theirs') });
  });

  test('avoids names used in another browser tab', () => {
    expect(openCode(mine, shared, ['shared.zmm']).activeFile).toBe('shared-1.zmm');
  });

  test('opening the same code again switches to its tab', () => {
    const once = openCode(mine, shared);
    const twice = openCode({ ...once, activeFile: 'main.py' }, shared);
    expect(twice).toEqual(once);
  });

  test('line endings do not make it a different file', () => {
    const once = openCode(mine, { ...shared, code: 'a\r\nb\rc' });
    expect(once.files['shared.zmm'].code).toBe('a\nb\nc');
    expect(openCode(once, { ...shared, code: 'a\r\nb\rc' })).toEqual(once);
  });

  test('an edited copy is kept and the original opens again', () => {
    const once = openCode(mine, shared);
    const edited = { ...once, files: { ...once.files, 'shared.zmm': file('theirs, edited') } };
    const again = openCode(edited, shared);
    expect(again.files['shared.zmm'].code).toBe('theirs, edited');
    expect(again.files['shared-1.zmm'].code).toBe('theirs');
  });

  test('same text in another language is another file', () => {
    expect(openCode(mine, { ...shared, code: 'py' }).activeFile).toBe('shared.zmm');
  });
});

describe('file names that are built-in properties', () => {
  test.each(['__proto__', 'constructor', 'toString'])('%s', name => {
    const renamed = renameFile(mine, 'main.py', name);
    expect(Object.keys(renamed.files)).toEqual(['main.zmm', name]);
    expect(renamed.files[renamed.activeFile]).toEqual(file('py', 'python'));
    expect(Object.keys(addFile(renamed, 'zmm').files)).toEqual(['main.zmm', name, 'main-1.zmm']);
    expect(Object.keys(closeFile(renamed, name).files)).toEqual(['main.zmm']);
  });

  test('do not count as taken', () => {
    expect(uniqueFileName('zmm', {})).toBe('main.zmm');
    expect(renameFile(mine, 'main.py', 'main.zmm')).toBe(mine);
  });
});

describe('storage', () => {
  let saved;
  const settings = loadEditor().settings;
  const store = workspace => storeEditor({ workspace, input: '', settings });
  const codes = () => Object.fromEntries(Object.entries(loadEditor().workspace.files).map(([n, f]) => [n, f.code]));
  const writeElsewhere = files => { saved = JSON.stringify({ workspace: { files, activeFile: Object.keys(files)[0] }, input: '', settings }); };

  beforeEach(() => {
    saved = null;
    vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key, value) => { saved = value; } });
    loadEditor();
  });
  afterEach(() => vi.unstubAllGlobals());

  test('an opened link is still there after a refresh', () => {
    store(mine);
    store(openCode(loadEditor().workspace, shared));
    expect(codes()).toEqual({ 'main.zmm': 'mine', 'main.py': 'py', 'shared.zmm': 'theirs' });
  });

  test('a file saved in another browser tab is not overwritten by an old copy', () => {
    store(mine);
    writeElsewhere({ ...mine.files, 'main.zmm': file('newer'), 'extra.zmm': file('extra') });
    store(openCode(mine, shared));
    expect(codes()).toEqual({ 'main.zmm': 'newer', 'main.py': 'py', 'extra.zmm': 'extra', 'shared.zmm': 'theirs' });
  });

  test('closed files stay closed', () => {
    store(mine);
    store(closeFile(mine, 'main.py'));
    expect(codes()).toEqual({ 'main.zmm': 'mine' });
  });

  test('damaged storage is replaced', () => {
    saved = '{bad';
    store(mine);
    expect(codes()).toEqual({ 'main.zmm': 'mine', 'main.py': 'py' });
  });

  test('a stored language that is a built-in property is refused', () => {
    writeElsewhere({ 'x.zmm': file('x', 'constructor') });
    expect(codes()).toEqual({ 'main.zmm': expect.stringContaining('Hello World') });
  });
});

describe('mergeFiles', () => {
  const base = { a: file('a'), b: file('b') };

  test('takes edits from both sides', () => {
    expect(mergeFiles(base, { a: file('a2'), b: file('b') }, { a: file('a'), b: file('b2') }, 'a'))
      .toEqual({ a: file('a2'), b: file('b2') });
  });

  test('my edit wins when both changed the same file', () => {
    expect(mergeFiles(base, { a: file('mine'), b: file('b') }, { a: file('theirs'), b: file('b') }, 'a').a.code).toBe('mine');
  });

  test('a file closed elsewhere goes away, unless it is open here', () => {
    expect(Object.keys(mergeFiles(base, base, { a: file('a') }, 'a'))).toEqual(['a']);
    expect(Object.keys(mergeFiles(base, base, { a: file('a') }, 'b'))).toEqual(['a', 'b']);
  });

  test('unsaved edits are not a change', () => {
    expect(mergeFiles(base, { a: file('typing', 'zmm', 'a'), b: base.b }, { a: file('a2'), b: base.b }, 'a').a.savedCode).toBe('a2');
  });
});
