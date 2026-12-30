import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Heading } from './pages';

const HEADER = 120; // a heading this far down counts as reached

function useCurrentHeading(headings: Heading[]) {
  const [current, setCurrent] = useState('');

  useEffect(() => {
    const update = () => {
      const isAtEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
      const reached = headings.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < HEADER);
      setCurrent((isAtEnd && scrollY > 0 ? headings : reached).at(-1)?.id ?? '');
    };
    update();
    addEventListener('scroll', update, { passive: true });
    return () => removeEventListener('scroll', update);
  }, [headings]);

  return current;
}

const OnThisPage = ({ headings }: { headings: Heading[] }) => {
  const current = useCurrentHeading(headings);
  return (
    <ul>
      {headings.map(({ id, text, depth }) => (
        <li key={id} data-depth={depth}>
          <Link to={`#${id}`} aria-current={id === current ? 'location' : undefined}>{text}</Link>
        </li>
      ))}
    </ul>
  );
};

export default OnThisPage;
