import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, Search, X } from 'lucide-react';

interface SearchableDeptSelectProps {
  depts: string[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id?: string;
}

export function SearchableDeptSelect({
  depts,
  value,
  onChange,
  placeholder = 'ค้นหาหรือเลือกหน่วยงาน...',
  id = 'dept-select',
}: SearchableDeptSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const uniqueDepts = useMemo(() => Array.from(new Set(depts)), [depts]);

  const filteredDepts = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return uniqueDepts;
    return uniqueDepts.filter((item) => item.toLowerCase().includes(trimmed));
  }, [uniqueDepts, query]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  const trimmedQuery = query.trim();
  const hasExactMatch = filteredDepts.some(
    (d) => d.toLowerCase() === trimmedQuery.toLowerCase()
  );

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <button
          id={id}
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className="w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-white px-3.5 py-2.5 text-left text-sm text-slate-800 transition-colors hover:border-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <span className={value ? 'truncate text-slate-900 font-medium' : 'truncate text-slate-400'}>
            {value || placeholder}
          </span>
          <span className="flex items-center gap-1 shrink-0">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="ล้างหน่วยงานที่เลือก"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onChange('');
                  }
                }}
                className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform duration-150 ${
                isOpen ? 'rotate-180 text-sky-600' : ''
              }`}
            />
          </span>
        </button>
      </div>

      {isOpen && (
        <div className="absolute z-40 mt-1.5 w-full rounded-xl border border-sky-200 bg-white shadow-lg shadow-sky-900/10 overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-100 bg-sky-50/40 px-3 py-2">
            <Search className="h-4 w-4 text-sky-500 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="พิมพ์ชื่อหน่วยงานเพื่อค้นหา หรือระบุเอง..."
              className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-slate-400 hover:text-slate-600 p-0.5"
                aria-label="ล้างคำค้นหา"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <ul className="max-h-60 overflow-y-auto py-1 divide-y divide-slate-50">
            {filteredDepts.length === 0 ? (
              <li className="px-3.5 py-3 text-xs text-slate-500 text-center">
                {uniqueDepts.length === 0
                  ? 'ยังไม่มีรายการในชีต tbldept (พิมพ์ชื่อหน่วยงานด้านบนเพื่อระบุเองได้)'
                  : `ไม่พบหน่วยงานที่ตรงกับ "${query}"`}
              </li>
            ) : (
              filteredDepts.map((dept, idx) => {
                const isSelected = dept === value;
                return (
                  <li key={`${dept}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(dept);
                        setIsOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left text-sm transition-colors flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-sky-50 text-sky-900 font-semibold'
                          : 'text-slate-700 hover:bg-rose-50/60 hover:text-slate-900'
                      }`}
                    >
                      <span className="truncate">{dept}</span>
                      {isSelected && (
                        <span className="text-xs font-medium text-sky-600 shrink-0">เลือกแล้ว</span>
                      )}
                    </button>
                  </li>
                );
              })
            )}

            {trimmedQuery && !hasExactMatch && (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onChange(trimmedQuery);
                    setIsOpen(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-sm font-semibold text-sky-700 bg-sky-50/50 hover:bg-sky-100/70 flex items-center gap-2"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span className="truncate">ใช้หน่วยงาน &ldquo;{trimmedQuery}&rdquo;</span>
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
