import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigationType, useParams } from 'react-router-dom';
import { Menu, Search, X } from 'lucide-react';
import Logo from '../components/landing/Logo';
import Markdown from '../components/docs/Markdown';
import OnThisPage from '../components/docs/OnThisPage';
import SearchDialog from '../components/docs/SearchDialog';
import { findPage, GROUP_NAMES, PAGES } from '../components/docs/pages';
import { EDITOR, GITHUB } from '../lib/siteLinks';
import '../components/docs/docs.css';

const SITE_TITLE = document.title;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
let hasOpened = false; // the first page of a visit counts as going back too

const Docs = () => {
  const { slug } = useParams();
  const { pathname, hash } = useLocation();
  const navigation = useNavigationType();
  const pagesMenu = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const page = findPage(slug);
  const at = page ? PAGES.indexOf(page) : -1;
  const [previous, next] = page ? [PAGES[at - 1], PAGES[at + 1]] : [];

  useEffect(() => {
    document.title = `${page?.title ?? 'Page not found'} | Z-- docs`;
    return () => { document.title = SITE_TITLE; };
  }, [page]);

  // Only scrolls the list itself. scrollIntoView could move the whole page.
  useEffect(() => {
    const list = pagesMenu.current!;
    const current = list.querySelector<HTMLElement>('[aria-current]');
    if (!current) return;
    const top = current.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (top < 0 || top > list.clientHeight - current.offsetHeight) list.scrollTop += top - list.clientHeight / 2;
  }, [page, isMenuOpen]);

  // After App has scrolled a new page to its top. Going back keeps the place instead.
  useEffect(() => {
    const isBack = navigation === 'POP' && hasOpened;
    if (hash && !isBack) document.getElementById(hash.slice(1))?.scrollIntoView();
    hasOpened = true;
  }, [pathname, hash, navigation]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isTyping = event.target instanceof HTMLInputElement;
      if ((event.key === 'k' && (event.metaKey || event.ctrlKey)) || (event.key === '/' && !isTyping)) {
        event.preventDefault();
        setIsSearching(true);
      }
    };
    addEventListener('keydown', onKeyDown);
    return () => removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="docs">
      <a href="#content" className="skip">Skip to content</a>
      <header>
        <button type="button" className="menu" ref={menuButton} aria-label={isMenuOpen ? 'Close menu' : 'Open menu'} aria-expanded={isMenuOpen} onClick={() => setIsMenuOpen(!isMenuOpen)}>
          {isMenuOpen ? <X /> : <Menu />}
        </button>
        <Link to="/" className="name"><Logo /><span>Z Studio</span></Link>
        <button type="button" className="search" onClick={() => setIsSearching(true)}>
          <Search aria-hidden="true" /><span>Search the docs</span><kbd>{isMac ? '⌘' : 'Ctrl'} K</kbd>
        </button>
        <nav aria-label="Site">
          <a href={GITHUB}>GitHub</a>
          <Link to={EDITOR}>Open editor</Link>
        </nav>
      </header>

      <div className="columns">
        <nav
          ref={pagesMenu} className="pages" aria-label="Docs" data-open={isMenuOpen || undefined}
          onKeyDown={event => {
            if (event.key !== 'Escape' || !isMenuOpen) return;
            setIsMenuOpen(false);
            menuButton.current!.focus();
          }}
        >
          {GROUP_NAMES.map(group => (
            <section key={group}>
              <h2>{group}</h2>
              <ul>
                {PAGES.filter(p => p.group === group).map(p => (
                  <li key={p.slug}>
                    <Link to={p.path} aria-current={p === page ? 'page' : undefined} onClick={() => setIsMenuOpen(false)}>{p.title}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>

        <main id="content" tabIndex={-1} key={page?.slug}>
          {page ? (
            <>
              <h1>{page.title}</h1>
              <p className="lead">{page.description}</p>
              {page.headings.length > 1 && (
                <details className="toc-small"><summary>On this page</summary><OnThisPage headings={page.headings} /></details>
              )}
              <Markdown tokens={page.body} />
              <nav className="around" aria-label="Next and previous page">
                {previous && <Link to={previous.path} rel="prev"><small>Previous</small>{previous.title}</Link>}
                {next && <Link to={next.path} rel="next"><small>Next</small>{next.title}</Link>}
              </nav>
              <p className="edit"><a href={`${GITHUB}/blob/master/client/src/docs/${page.slug}.md`}>Improve this page on GitHub</a></p>
            </>
          ) : (
            <>
              <h1>Page not found</h1>
              <p className="lead">There is no docs page at this address. Pick one from the list, or <Link to="/docs">start at the beginning</Link>.</p>
            </>
          )}
        </main>

        <aside className="toc">
          {page && page.headings.length > 1 && (
            <nav aria-labelledby="toc-title"><h2 id="toc-title">On this page</h2><OnThisPage headings={page.headings} /></nav>
          )}
        </aside>
      </div>
      {isSearching && <SearchDialog onClose={() => setIsSearching(false)} />}
    </div>
  );
};

export default Docs;
