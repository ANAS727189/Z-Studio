import { useState } from 'react';
import { Link } from 'react-router-dom';
import HackerScreen from '../components/custom-ui/HackerScreen';
import Brand from '../components/brand/Brand';
import LanguageCard from '../components/landing/LanguageCard';
import LineTrace from '../components/landing/LineTrace';
import TryIt from '../components/landing/TryIt';
import { DEMO_VIDEO, EDITOR, GITHUB } from '../lib/siteLinks';
import '../components/landing/landing.css';

const LandingPage = () => {
  const [isHacked, setIsHacked] = useState(false);
  if (isHacked) return <HackerScreen onClose={() => setIsHacked(false)} />;

  return (
    <div className="landing">
      <header className="top">
        <Brand />
        <nav>
          <Link to="/docs">Docs</Link>
          <a href={GITHUB}>GitHub</a>
          <Link to={EDITOR} className="top-editor">Open editor</Link>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="intro">
            <h1>Z-- is a programming language I built from scratch. Try it.</h1>
            <p>Change the program and press Run. It compiles and runs right here in your browser. No account, nothing to install.</p>
          </div>
          <TryIt />
        </section>

        <section>
          <div className="intro">
            <h2>Follow one line through the compiler</h2>
            <p>Pick a line. This is what my compiler really makes of it. The full editor shows the same for your own code, while you type.</p>
          </div>
          <LineTrace />
        </section>

        <section>
          <div className="intro">
            <h2>The language fits on a card</h2>
            <p>Every program sits between <code>start</code> and <code>end</code>. The rest you can pick up in ten minutes.</p>
          </div>
          <LanguageCard />
          <p><Link to="/docs">Read the docs</Link></p>
        </section>

        <section>
          <h2>A real editor around it</h2>
          <img src="/z-studio-editor.webp" width={1440} height={860} loading="lazy" alt="The Z Studio editor: a Z-- program on the left, and on the right the code the compiler made from it." />
          <ul className="facts">
            <li>Mistakes are underlined while you type, in plain words.</li>
            <li>Share a program as a link. The code is in the link itself, not on a server.</li>
            <li>It also runs C, C++, Java, Python, JavaScript, Rust and Go.</li>
          </ul>
          <p>
            <Link to={EDITOR} className="button-main">Open the editor</Link>
            {DEMO_VIDEO && <a href={DEMO_VIDEO} className="button-plain">Watch the demo</a>}
          </p>
        </section>

        <section>
          <div className="intro">
            <h2>Why I made this</h2>
            <div>
              <p>
                Hi, I'm Anas. I read Austin Henley's blog posts about writing a compiler and wanted one of my own.
                So I wrote the lexer, the parser and the code generators by hand, and then an editor to use it in. It was fun, which was the whole point.
              </p>
              <p className="contact">
                <a href="mailto:anas23khan083@gmail.com">Email</a>
                <a href="https://github.com/ANAS727189">GitHub</a>
                <a href="https://www.linkedin.com/in/anas-khan83">LinkedIn</a>
                <a href="https://x.com/Anas_is_me">X</a>
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <span>Z Studio</span>
        <button type="button" onClick={() => setIsHacked(true)}>Do not press</button>
      </footer>
    </div>
  );
};

export default LandingPage;
