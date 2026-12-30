import { Fragment, type ReactNode } from 'react';
import type { Token, Tokens } from 'marked';
import { Info, Lightbulb, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import CodeBlock from './CodeBlock';
import { headingId, plainText, decodeEntities } from './pages';

const ALERTS = {
  NOTE: { name: 'Note', Icon: Info },
  TIP: { name: 'Tip', Icon: Lightbulb },
  WARNING: { name: 'Warning', Icon: TriangleAlert },
};

const all = (tokens: Token[] = []): ReactNode => tokens.map((token, i) => <Fragment key={i}>{render(token)}</Fragment>);

function alert({ tokens }: Tokens.Blockquote): ReactNode {
  const [first, ...rest] = tokens as [Tokens.Paragraph, ...Token[]];
  const kind = /^\[!(NOTE|TIP|WARNING)\]\n?/.exec(first?.text ?? '')?.[1] as keyof typeof ALERTS | undefined;
  if (!kind) return <blockquote>{all(tokens)}</blockquote>;
  const { name, Icon } = ALERTS[kind];
  const [mark, ...words] = first.tokens;
  const text = { ...mark, text: (mark as Tokens.Text).text.replace(/^\[!\w+\]\n?/, '') } as Token;
  return (
    <aside className={`alert alert-${kind.toLowerCase()}`}>
      <Icon role="img" aria-label={name} />
      <div><p>{all([text, ...words])}</p>{all(rest)}</div>
    </aside>
  );
}

function table({ header, rows }: Tokens.Table): ReactNode {
  return (
    <div className="scroll-x" tabIndex={0} role="region" aria-label="Table">
      <table>
        <thead><tr>{header.map((cell, i) => <th key={i} scope="col">{all(cell.tokens)}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{all(cell.tokens)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function heading(token: Tokens.Heading): ReactNode {
  const Tag = `h${token.depth}` as 'h2';
  const id = headingId(plainText([token]));
  return <Tag id={id}><Link to={`#${id}`}>{all(token.tokens)}</Link></Tag>;
}

function render(token: Token): ReactNode {
  switch (token.type) {
    case 'heading': return heading(token as Tokens.Heading);
    case 'paragraph': return <p>{all(token.tokens)}</p>;
    case 'code': return <CodeBlock info={token.lang ?? ''} code={token.text} />;
    case 'table': return table(token as Tokens.Table);
    case 'blockquote': return alert(token as Tokens.Blockquote);
    case 'list': {
      const List = token.ordered ? 'ol' : 'ul';
      return <List>{(token as Tokens.List).items.map((item, i) => <li key={i}>{all(item.tokens)}</li>)}</List>;
    }
    case 'image': return <img src={token.href} alt={token.text} />;
    case 'link': return token.href.startsWith('/') || token.href.startsWith('#')
      ? <Link to={token.href}>{all(token.tokens)}</Link>
      : <a href={token.href}>{all(token.tokens)}</a>;
    case 'codespan': return <code>{decodeEntities(token.text)}</code>;
    case 'strong': return <strong>{all(token.tokens)}</strong>;
    case 'em': return <em>{all(token.tokens)}</em>;
    case 'br': return <br />;
    case 'space': return null;
    default: return 'tokens' in token && token.tokens ? all(token.tokens) : decodeEntities('text' in token ? token.text : token.raw);
  }
}

// Shows the parts of markdown that the docs use, as React elements instead of HTML text.
const Markdown = ({ tokens }: { tokens: Token[] }) => all(tokens);

export default Markdown;
