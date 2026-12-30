import { X } from 'lucide-react';
import type { Notice } from '../../hooks/useOpenCode';

const NoticeBar = ({ notice, onDismiss }: { notice: Notice | null; onDismiss: () => void }) => (
  <div role="status" className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-lg empty:hidden">
    {notice && (
      <div className="flex items-center gap-3 rounded-lg border border-[#2a2a34] bg-[#1a1a24] py-2 pl-4 pr-2 text-sm text-gray-200 shadow-2xl">
        <p className="min-w-0 flex-1">{notice.text}</p>
        {notice.action && (
          <button
            type="button"
            onClick={() => {
              notice.action!.run();
              onDismiss();
            }}
            className="shrink-0 cursor-pointer rounded-md px-2 py-1 font-medium text-purple-400 hover:bg-[#2a2a34] hover:text-purple-300"
          >
            {notice.action.label}
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="shrink-0 cursor-pointer rounded-md p-1.5 text-gray-400 hover:bg-[#2a2a34] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    )}
  </div>
);

export default NoticeBar;
