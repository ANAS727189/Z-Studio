import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

// New pages start at the top, and going back returns to where the reader was. Browsers do the second
// part themselves, but not for addresses with a #, where they jump to the heading again.
export function useScrollPosition() {
  const { key, pathname } = useLocation();
  const isBack = useNavigationType() === 'POP';
  const positions = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    history.scrollRestoration = 'manual';
  }, []);

  useLayoutEffect(() => {
    if (!isBack) scrollTo(0, 0);
  }, [pathname, isBack]);

  useLayoutEffect(() => {
    const saved = positions.current;
    if (isBack) scrollTo(0, saved.get(key) ?? 0);
    const save = () => saved.set(key, scrollY);
    addEventListener('scroll', save, { passive: true });
    return () => removeEventListener('scroll', save);
  }, [key, isBack]);
}
