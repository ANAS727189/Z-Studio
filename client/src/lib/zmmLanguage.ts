import type { Monaco } from '@monaco-editor/react';

// Teaches Monaco the Z-- syntax. Keep the keywords in step with Compiler/src/token.js.
export function registerZmmLanguage(monaco: Monaco) {
  const alreadyRegistered = monaco.languages
    .getLanguages()
    .some((language: { id: string }) => language.id === 'z--');
  if (alreadyRegistered) return;

  monaco.languages.register({ id: 'z--' });

  monaco.languages.setLanguageConfiguration('z--', {
    comments: { lineComment: '//', blockComment: ['/*', '*/'] },
    brackets: [['{', '}'], ['[', ']'], ['(', ')']],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"', notIn: ['string', 'comment'] },
    ],
  });

  monaco.languages.setMonarchTokensProvider('z--', {
    ignoreCase: true, // the compiler accepts keywords in any case
    keywords: [
      'start', 'end', 'let', 'if', 'else', 'while', 'for', 'break', 'continue',
      'fun', 'arg', 'return', 'true', 'false',
    ],
    builtins: ['print', 'input'],
    tokenizer: {
      root: [
        [/[a-z_][a-z0-9_]*/, {
          cases: { '@keywords': 'keyword', '@builtins': 'type.identifier', '@default': 'identifier' },
        }],
        [/0x[0-9a-f]+/, 'number.hex'],
        [/0b[01]+/, 'number.binary'],
        [/0o[0-7]+/, 'number.octal'],
        [/\d+(\.\d+)?/, 'number'],
        [/"[^"]*"/, 'string'],
        [/"[^"]*$/, 'string.invalid'],
        [/\/\/.*$/, 'comment'],
        [/\/\*/, 'comment', '@comment'],
        [/[{}()[\]]/, '@brackets'],
        [/[-+*/%=!<>&|^]+/, 'operator'],
      ],
      comment: [
        [/[^*]+/, 'comment'],
        [/\*\//, 'comment', '@pop'],
        [/\*/, 'comment'],
      ],
    },
  });
}
