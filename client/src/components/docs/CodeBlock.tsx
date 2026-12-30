import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Copy, Play } from 'lucide-react';
import { colorLine } from '../../lib/outputColors';
import { EDITOR } from '../../lib/siteLinks';
import { encodeShare } from '../../utils/share';
import { highlight } from '../code/highlight';

const NAMES: Record<string, string> = {
  zmm: 'Z--', bash: 'Terminal', c: 'C', llvm: 'LLVM IR', wasm: 'WebAssembly', js: 'JavaScript', text: 'Text', json: 'JSON', output: 'Output',
};
const GENERATED = { llvm: 'ir', c: 'c', wasm: 'wasm' } as const;

function colored(language: string, code: string) {
  if (language === 'zmm') return highlight(code);
  if (!(language in GENERATED)) return code;
  return code.split('\n').map((line, i) => (
    <span key={i}>
      {colorLine(GENERATED[language as keyof typeof GENERATED], line).map(([color, part], j) => <span key={j} className={color}>{part}</span>)}
      {'\n'}
    </span>
  ));
}

const attribute = (info: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(info)?.[1];

// info is what follows the three backticks, such as: zmm input="3 4"
const CodeBlock = ({ info, code }: { info: string; code: string }) => {
  const navigate = useNavigate();
  const [isCopied, setIsCopied] = useState(false);
  const language = info.split(' ')[0];
  const isProgram = language === 'zmm' && /^\s*start\b/.test(code);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const copy = () => navigator.clipboard?.writeText(code).then(() => setIsCopied(true), () => {});

  const openInEditor = async () => {
    const input = attribute(info, 'input')?.replaceAll('\\n', '\n') ?? '';
    const hash = await encodeShare({ language: 'zmm', code: `${code}\n`, input }).catch(() => null);
    navigate(EDITOR + (hash ?? ''));
  };

  return (
    <figure className="code" data-language={language} data-error={/ error\b/.test(info) || undefined}>
      <figcaption>
        <span>{attribute(info, 'title') ?? NAMES[language] ?? ''}</span>
        {isProgram && <button type="button" onClick={openInEditor}><Play aria-hidden="true" />Run in the editor</button>}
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
