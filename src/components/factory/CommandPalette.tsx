import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';

export interface PaletteCommand {
  id: string;
  label: string;
  section: string;
  shortcut?: string;
  keywords?: string;
  run: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  commands: PaletteCommand[];
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  commands,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((cmd) => {
      const hay = `${cmd.label} ${cmd.section} ${cmd.keywords ?? ''}`.toLowerCase();
      return q.split(/\s+/).every((part) => hay.includes(part));
    });
  }, [commands, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) =>
          filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, filtered, activeIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Command palette"
        className="w-full max-w-xl rounded-xl bg-[#0b0e14] border border-white/16 shadow-[0_24px_70px_rgba(0,0,0,0.75)] overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/10">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Run command, replay attack, switch pack, export FRE 902..."
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs font-mono text-slate-500">
              No matching commands for “{query}”
            </div>
          ) : (
            filtered.map((cmd, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    cmd.run();
                    onClose();
                  }}
                  className={`w-full px-3 py-2 rounded-lg flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                    selected ? 'bg-white/12 text-white' : 'text-slate-300 hover:bg-white/6'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{cmd.label}</div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {cmd.section}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {cmd.shortcut && (
                      <span className="text-[10px] font-mono text-slate-400 px-1.5 py-0.5 rounded border border-white/12 bg-white/5">
                        {cmd.shortcut}
                      </span>
                    )}
                    {selected && <CornerDownLeft className="w-3.5 h-3.5 text-slate-400" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-white/10 bg-[#080a0f] flex items-center justify-between text-[10px] font-mono text-slate-500">
          <span>↑↓ Navigate · Enter Execute · Esc Close</span>
          <span>{filtered.length} commands</span>
        </div>
      </div>
    </div>
  );
};
