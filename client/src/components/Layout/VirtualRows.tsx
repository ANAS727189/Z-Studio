import { useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';

interface VirtualRowsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  count: number;
  rowHeight: number;
  minWidth?: string;
  children: (index: number) => ReactNode;
  // Scrolls this row into view whenever scrollKey changes, unless it is already visible.
  scrollTo: number | null;
  scrollKey: unknown;
}

const EXTRA = 10; // rows drawn beyond each edge, so fast scrolling shows no gaps

// A scrolling list that only draws the rows on screen. A 500-line program has thousands.
const VirtualRows = ({ count, rowHeight, minWidth, children, scrollTo, scrollKey, className = '', ...rest }: VirtualRowsProps) => {
  const box = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
    observer.observe(box.current!);
    setHeight(box.current!.clientHeight);
    return () => observer.disconnect();
  }, []);

  const target = useRef(scrollTo);
  target.current = scrollTo;
  useLayoutEffect(() => {
    const view = box.current!;
    if (target.current === null) return;
    const y = target.current * rowHeight;
    if (y < view.scrollTop || y + rowHeight > view.scrollTop + view.clientHeight) {
      view.scrollTop = y - view.clientHeight / 3;
    }
  }, [scrollKey, rowHeight]);

  const first = Math.max(0, Math.floor(top / rowHeight) - EXTRA);
  const last = Math.min(count, Math.ceil((top + height) / rowHeight) + EXTRA);
  const rows = [];
  for (let i = first; i < last; i++) rows.push(children(i));

  return (
    <div
      ref={box}
      tabIndex={0}
      onScroll={() => setTop(Math.floor(box.current!.scrollTop / rowHeight) * rowHeight)}
      className={`overflow-auto outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-purple-500/60 ${className}`}
      {...rest}
    >
      <div className="min-w-full" style={{ height: count * rowHeight, width: minWidth }}>
        <div className="w-max min-w-full" style={{ transform: `translateY(${first * rowHeight}px)` }}>{rows}</div>
      </div>
    </div>
  );
};

export default VirtualRows;
