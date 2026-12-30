import { useEffect, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
import { encodeShare, type SharedCode } from '../../utils/share';

const COPIED_MS = 2000;
const LONG_LINK = 8000;

async function makeLink(shared: SharedCode): Promise<string> {
  const hash = await encodeShare(shared).catch(() => {
    throw new Error('This browser is too old to make share links.');
  });
  if (!hash) throw new Error('This is too long to share. Code and input can be up to 64 KB each.');
  return location.origin + location.pathname + hash;
}

async function copy(link: Promise<string>): Promise<boolean> {
  try {
    // Safari only copies during the click itself, so it gets a promise instead of waiting for the link.
    const text = link.then(url => new Blob([url], { type: 'text/plain' }));
    text.catch(() => {}); // a link that failed is reported by the caller
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })]);
    return true;
  } catch {
    return navigator.clipboard?.writeText(await link).then(() => true, () => false) ?? false;
  }
}

const hasShareSheet = () => 'share' in navigator && matchMedia('(pointer: coarse)').matches;

// True when the phone's own share sheet took over, even if it was then dismissed.
async function openShareSheet(url: string): Promise<boolean> {
  try {
    await navigator.share({ url });
    return true;
  } catch (err) {
    return err instanceof DOMException && err.name === 'AbortError';
  }
}

interface ShareButtonProps extends SharedCode {
  onNotice: (notice: { text: string }) => void;
}

const ShareButton = ({ language, code, input, onNotice }: ShareButtonProps) => {
  const [isCopied, setIsCopied] = useState(false);
  const [linkToSelect, setLinkToSelect] = useState<string | null>(null);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const handleShare = async () => {
    const link = makeLink({ language, code, input });
    try {
      if (hasShareSheet() && (await openShareSheet(await link))) return;
      if (!(await copy(link))) return setLinkToSelect(await link);
      setIsCopied(true);
      const { length } = await link;
      if (length > LONG_LINK) {
        onNotice({ text: `The link is copied, but it is ${length.toLocaleString('en')} characters long. Some apps may cut it off.` });
      }
    } catch (err) {
      onNotice({ text: (err as Error).message });
    }
  };

  return (
    <div className="relative">
      <Button
        onClick={handleShare}
        aria-label={isCopied ? 'Link copied' : 'Share'}
        title="Copy a link to this code and input"
        className="px-2.5"
      >
        {isCopied ? <Check className="text-mint" /> : <Share2 />}
        <span className="hidden sm:inline">{isCopied ? 'Link copied' : 'Share'}</span>
      </Button>
      <span
        role="status"
        className={isCopied
          ? 'absolute right-0 top-full mt-1 whitespace-nowrap rounded-full border border-line bg-raised px-3 py-1 text-xs text-snow sm:sr-only'
          : 'sr-only'}
      >
        {isCopied && 'Link copied'}
      </span>
      {linkToSelect && (
        <Dialog
          title="Copy this link"
          description="Your browser did not let the page copy it for you."
          onClose={() => setLinkToSelect(null)}
        >
          <div className="p-4">
            <input
              readOnly
              data-autofocus
              aria-label="Link"
              value={linkToSelect}
              onFocus={e => e.target.select()}
              className="w-full rounded-xl bg-deep px-3 py-2 font-mono text-base text-snow focus-visible:outline-2 focus-visible:outline-azure sm:text-sm"
            />
            {linkToSelect.length > LONG_LINK && (
              <p className="mt-2 text-sm text-soft">
                It is {linkToSelect.length.toLocaleString('en')} characters long. Some apps may cut it off.
              </p>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
};

export default ShareButton;
