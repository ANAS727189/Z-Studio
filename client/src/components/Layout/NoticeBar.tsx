import { X } from 'lucide-react';
import { Button } from '../ui/button';
import type { Notice } from '../../hooks/useOpenCode';

const NoticeBar = ({ notice, onDismiss }: { notice: Notice | null; onDismiss: () => void }) => (
  <div role="status" className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-lg empty:hidden">
    {notice && (
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-raised py-2 pl-4 pr-2 text-sm text-snow shadow-xl shadow-ink/40">
        <p className="min-w-0 flex-1">{notice.text}</p>
        {notice.action && (
          <Button
            size="sm"
            onClick={() => {
              notice.action!.run();
              onDismiss();
            }}
            className="px-2 text-azure hover:text-azure"
          >
            {notice.action.label}
          </Button>
        )}
        <Button size="icon" onClick={onDismiss} aria-label="Dismiss"><X /></Button>
      </div>
    )}
  </div>
);

export default NoticeBar;
