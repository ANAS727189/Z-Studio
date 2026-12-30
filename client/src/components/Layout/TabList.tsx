import type { KeyboardEvent } from 'react';

interface TabListProps<Id extends string> {
  label: string;
  tabs: readonly { id: Id; label: string }[];
  active: Id;
  controls: string; // id of the panel. Each tab gets the id `${controls}-${tab}`.
  onChange: (id: Id) => void;
  className: string;
  tabClassName: string;
}

function TabList<Id extends string>({ label, tabs, active, controls, onChange, className, tabClassName }: TabListProps<Id>) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!by) return;
    event.preventDefault();
    const index = (tabs.findIndex(tab => tab.id === active) + by + tabs.length) % tabs.length;
    onChange(tabs[index].id);
    (event.currentTarget.children[index] as HTMLElement).focus();
  };

  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className={`flex shrink-0 ${className}`}>
      {tabs.map(tab => (
        <button
          key={tab.id} id={`${controls}-${tab.id}`} type="button" role="tab"
          aria-selected={tab.id === active} aria-controls={controls} tabIndex={tab.id === active ? 0 : -1}
          onClick={() => onChange(tab.id)}
          className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-azure ${tab.id === active ? 'bg-line text-snow' : 'text-soft hover:text-snow'} ${tabClassName}`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export default TabList;
