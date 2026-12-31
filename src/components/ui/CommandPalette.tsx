import { type ReactNode, useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Search, Keyboard, ChevronRight, type LucideIcon } from 'lucide-react';

export interface CommandItem {
  key: string;
  label: string;
  description?: string;
  icon?: LucideIcon | ReactNode;
  shortcut?: string;
  section?: string;
  disabled?: boolean;
  onSelect: () => void;
  keywords?: string[];
}

export interface CommandSection {
  title: string;
  items: CommandItem[];
}

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  items: CommandItem[];
  placeholder?: string;
  title?: string;
  description?: string;
  className?: string;
}

function fuzzyMatch(query: string, item: CommandItem): number {
  const searchText = `${item.label} ${item.description || ''} ${item.keywords?.join(' ') || ''}`.toLowerCase();
  const q = query.toLowerCase();

  if (!q) return 0;

  // Exact match at start
  if (item.label.toLowerCase().startsWith(q)) return 100;

  // Contains exact phrase
  if (searchText.includes(q)) return 80;

  // Fuzzy match - check if all characters appear in order
  let score = 0;
  let searchIndex = 0;
  for (const char of q) {
    const foundIndex = searchText.indexOf(char, searchIndex);
    if (foundIndex === -1) return -1;
    score += searchIndex === foundIndex ? 10 : 1;
    searchIndex = foundIndex + 1;
  }
  return score;
}

export function CommandPalette({
  isOpen,
  onClose,
  items,
  placeholder = 'Type a command or search...',
  title,
  description,
  className = '',
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filteredItems = useMemo(() => {
    if (!query.trim()) {
      return items.filter((item) => !item.disabled);
    }
    return items
      .filter((item) => !item.disabled)
      .map((item) => ({ item, score: fuzzyMatch(query, item) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ item }) => item);
  }, [query, items]);

  const sections = useMemo(() => {
    const grouped: Record<string, CommandItem[]> = {};
    filteredItems.forEach((item) => {
      const section = item.section || 'Commands';
      if (!grouped[section]) grouped[section] = [];
      grouped[section].push(item);
    });
    return Object.entries(grouped).map(([title, items]) => ({ title, items }));
  }, [filteredItems]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      switch (e.key) {
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex((prev) => Math.min(prev + 1, filteredItems.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex((prev) => Math.max(prev - 1, 0));
          break;
        case 'Enter':
          e.preventDefault();
          if (filteredItems[selectedIndex]) {
            filteredItems[selectedIndex].onSelect();
            onClose();
          }
          break;
        case 'Tab':
          e.preventDefault();
          setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
          break;
      }
    },
    [filteredItems, selectedIndex, onClose]
  );

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
      document.addEventListener('keydown', (e) => {
        if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          onClose();
        }
      });
    }
  }, [isOpen, onClose]);

  useEffect(() => {
    if (listRef.current && filteredItems[selectedIndex]) {
      const itemElement = listRef.current.children[selectedIndex] as HTMLElement;
      itemElement?.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, filteredItems]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Command palette'}
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in-150"
        aria-hidden="true"
      />
      <div
        className={`
          relative w-full max-w-2xl
          bg-[var(--mf-bg-surface)] border border-[var(--mf-border-default)]
          rounded-xl shadow-[var(--mf-shadow-modal)]
          animate-in slide-in-from-top-4 fade-in-200
          ${className}
        `}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-[var(--mf-border-subtle)]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--mf-text-tertiary)]" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className={`
                w-full pl-10 pr-12 py-3 text-base
                bg-[var(--mf-bg-muted)] border border-[var(--mf-border-subtle)]
                rounded-lg text-[var(--mf-text-primary)]
                placeholder:text-[var(--mf-text-tertiary)]
                focus:outline-none focus:border-[var(--mf-color-brand-primary)]
                focus:ring-2 focus:ring-[var(--mf-color-brand-primary)]/20
              `}
              autoComplete="off"
              spellCheck={false}
              aria-label="Search commands"
              aria-autocomplete="list"
              aria-controls="command-list"
              aria-activedescendant={filteredItems[selectedIndex]?.key}
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-mono text-[var(--mf-text-tertiary)] bg-[var(--mf-bg-surface)] border border-[var(--mf-border-subtle)] rounded">
              <Keyboard className="w-3 h-3 inline-block align-middle" /> K
            </kbd>
          </div>
          {description && (
            <p className="mt-2 text-sm text-[var(--mf-text-tertiary)]">{description}</p>
          )}
        </div>

        <div
          ref={listRef}
          id="command-list"
          role="listbox"
          aria-label="Available commands"
          className="max-h-96 overflow-auto"
        >
          {sections.length === 0 ? (
            <div className="p-8 text-center text-[var(--mf-text-tertiary)]">
              <Search className="w-10 h-10 mx-auto mb-3 opacity-50" />
              <p>No commands found</p>
              <p className="text-sm mt-1">Try a different search term</p>
            </div>
          ) : (
            sections.map((section, sectionIndex) => (
              <div key={sectionIndex}>
                <div className="px-4 py-2 text-xs font-semibold text-[var(--mf-text-tertiary)] uppercase tracking-wider bg-[var(--mf-bg-muted)] border-b border-[var(--mf-border-subtle)]">
                  {section.title}
                </div>
                {section.items.map((item, itemIndex) => {
                  const globalIndex = filteredItems.indexOf(item);
                  const isSelected = globalIndex === selectedIndex;
                  return (
                    <button
                      key={item.key}
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={item.disabled}
                      id={item.key}
                      onClick={() => {
                        item.onSelect();
                        onClose();
                      }}
                      onMouseEnter={() => setSelectedIndex(globalIndex)}
                      className={`
                        w-full px-4 py-3 text-left flex items-center gap-3
                        transition-colors
                        ${isSelected ? 'bg-[var(--mf-color-brand-primary-light)]' : 'hover:bg-[var(--mf-bg-hover)]'}
                        ${item.disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                      `}
                      disabled={item.disabled}
                    >
                      {item.icon && (
                        <span className="w-5 h-5 flex-shrink-0 flex items-center justify-center text-[var(--mf-text-tertiary)]">
                          {typeof item.icon === 'function' || (typeof item.icon === 'object' && 'render' in item.icon)
                            ? (() => { const Icon = item.icon as LucideIcon; return <Icon className="w-5 h-5" />; })()
                            : item.icon}
                        </span>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className={`
                          text-sm font-medium truncate
                          ${isSelected ? 'text-[var(--mf-color-brand-primary)]' : 'text-[var(--mf-text-primary)]'}
                          ${item.disabled ? 'text-[var(--mf-text-tertiary)]' : ''}
                        `}>
                          {item.label}
                        </p>
                        {item.description && (
                          <p className={`
                            text-xs truncate
                            ${isSelected ? 'text-[var(--mf-color-brand-primary)]/70' : 'text-[var(--mf-text-tertiary)]'}
                          `}>
                            {item.description}
                          </p>
                        )}
                      </div>
                      {item.shortcut && (
                        <kbd className="px-2 py-0.5 text-xs font-mono text-[var(--mf-text-tertiary)] bg-[var(--mf-bg-muted)] border border-[var(--mf-border-subtle)] rounded">
                          {item.shortcut}
                        </kbd>
                      )}
                      {isSelected && (
                        <ChevronRight className="w-4 h-4 text-[var(--mf-color-brand-primary)] flex-shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-3 border-t border-[var(--mf-border-subtle)] bg-[var(--mf-bg-muted)] rounded-b-xl">
          <p className="text-xs text-[var(--mf-text-tertiary)] text-center">
            <kbd className="px-1.5 py-0.5 font-mono bg-[var(--mf-bg-surface)] border border-[var(--mf-border-default)] rounded">
              Esc
            </kbd>{' '}
            to close •{' '}
            <kbd className="px-1.5 py-0.5 font-mono bg-[var(--mf-bg-surface)] border border-[var(--mf-border-default)] rounded">
              ⌘K
            </kbd>{' '}
            to reopen
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}

export function useCommandPalette() {
  const [isOpen, setIsOpen] = useState(false);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        toggle();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [toggle]);

  return { isOpen, open, close, toggle, setIsOpen };
}