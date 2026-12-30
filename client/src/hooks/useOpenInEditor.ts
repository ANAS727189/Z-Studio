import { useNavigate } from 'react-router-dom';
import { EDITOR } from '../lib/siteLinks';
import { encodeShare } from '../utils/share';

// Opens a Z-- program in a new tab of the editor, the same way a share link does.
export function useOpenInEditor() {
  const navigate = useNavigate();
  return async (code: string, input = '') => {
    // Null when it is too long, or the browser too old. The editor then opens with the user's own files.
    const hash = await encodeShare({ language: 'zmm', code, input }).catch(() => null);
    navigate(EDITOR + (hash ?? ''));
  };
}
