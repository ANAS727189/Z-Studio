import { Fragment, useEffect, useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import { useOpenInEditor } from '../../hooks/useOpenInEditor';
import ColoredLine, { type GeneratedLanguage } from '../code/ColoredLine';
import { highlight } from '../code/highlight';

const NAMES: Record<string, string> = {
  zmm: 'Z--', bash: 'Terminal', c: 'C', llvm: 'LLVM IR', wasm: 'WebAssembly', js: 'JavaScript', text: 'Text', json: 'JSON', output: 'Output',
};
const GENERATED: Record<string, GeneratedLanguage> = { llvm: 'ir', c: 'c', wasm: 'wasm' };

function colored(language: string, code: string) {
  if (language === 'zmm') return highlight(code);
  const generated = GENERATED[language];
  if (!generated) return code;
  return code.split('\n').map((line, i) => <Fragment key={i}><ColoredLine language={generated} text={line} />{'\n'}</Fragment>);
}

const attribute = (info: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(info)?.[1];

// info is what follows the three backticks, such as: zmm input="3 4"
const CodeBlock = ({ info, code }: { info: string; code: string }) => {
  const openInEditor = useOpenInEditor();
  const [isCopied, setIsCopied] = useState(false);
  const language = info.split(' ')[0];
  const isProgram = language === 'zmm' && /^\s*start\b/.test(code);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const copy = () => navigator.clipboard?.writeText(code).then(() => setIsCopied(true), () => {});

  const input = attribute(info, 'input')?.replaceAll('\\n', '\n');

  return (
    <figure className="code" data-language={language} data-error={/ error\b/.test(info) || undefined}>
      <figcaption>
        <span>{attribute(info, 'title') ?? NAMES[language] ?? ''}</span>
        {isProgram && <button type="button" onClick={() => openInEditor(`${code}\n`, input)}><Play aria-hidden="true" />Run in the editor</button>}
        {language !== 'output' && (
          <button type="button" onClick={copy}>
            {isCopied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            <span aria-live="polite">{isCopied ? 'Copied' : 'Copy'}</span>
          </button>
        )}
      </figcaption>
      <pre tabIndex={0}><code>{colored(language, code)}</code></pre>
    </figure>
  );
};

export default CodeBlock;
