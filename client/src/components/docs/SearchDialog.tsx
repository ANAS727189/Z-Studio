import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { search } from './search';

const SearchDialog = ({ onClose }: { onClose: () => void }) => {
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const hits = useMemo(() => search(query), [query]);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active, hits]);

  const open = (path: string) => {
    onClose();
    navigate(path);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && hits.length > 0) {
      event.preventDefault();
      setActive((active + step + hits.length) % hits.length);
    }
    if (event.key === 'Enter' && hits[active]) {
      event.preventDefault();
      open(hits[active].path);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="docs-search"
      aria-label="Search the docs"
      onClose={onClose}
      onClick={event => event.target === dialog.current && onClose()}
    >
      <div className="search-box">
        <Search aria-hidden="true" />
        <input
          type="text"
          role="combobox"
          aria-label="Search the docs"
          aria-expanded={hits.length > 0}
          aria-controls="search-hits"
          aria-activedescendant={hits.length > 0 ? `hit-${active}` : undefined}
          placeholder="Search the docs"
          value={query}
          onChange={event => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          autoFocus
          autoComplete="off"
          spellCheck={false}
        />
        <button type="button" onClick={onClose}>Close</button>
      </div>
      <ul ref={list} id="search-hits" role="listbox" aria-label="Results">
        {hits.map((hit, i) => (
          <li
            key={hit.path} id={`hit-${i}`} role="option" aria-selected={i === active}
            onMouseMove={() => setActive(i)} onClick={() => open(hit.path)}
          >
            <b>{hit.heading || hit.page.title}</b>
            {hit.heading && <span>{hit.page.title}</span>}
            <p>{hit.before}<mark>{hit.match}</mark>{hit.after}</p>
          </li>
        ))}
      </ul>
      <p className="search-empty" role="status">
        {query.trim() && hits.length === 0 ? `Nothing found for "${query.trim()}". Try a shorter word.` : ''}
      </p>
    </dialog>
  );
};

export default SearchDialog;
