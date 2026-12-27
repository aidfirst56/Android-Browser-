import { useMemo, useState } from 'react';
import { Puzzle, Search, Star, Trash2 } from 'lucide-react';
import { ExtensionItem } from '../types/browser';

interface ExtensionsViewProps {
  extensions: ExtensionItem[];
  onToggleInstall: (id: string) => void;
  onToggleEnable: (id: string) => void;
}

const CATEGORIES: Array<{ id: 'all' | ExtensionItem['category']; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'privacy', label: 'الخصوصية' },
  { id: 'media', label: 'الفيديو والوسائط' },
  { id: 'appearance', label: 'المظهر' },
  { id: 'productivity', label: 'الإنتاجية' },
];

export function ExtensionsView({
  extensions,
  onToggleInstall,
  onToggleEnable,
}: ExtensionsViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | ExtensionItem['category']>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return extensions.filter((ext) => {
      const matchCat = category === 'all' || ext.category === category;
      const matchQuery =
        !q ||
        ext.name.toLowerCase().includes(q) ||
        ext.summary.toLowerCase().includes(q) ||
        ext.author.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [extensions, query, category]);

  const installedCount = extensions.filter((e) => e.installed).length;
  const activeCount = extensions.filter((e) => e.installed && e.enabled).length;

  return (
    <section className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100">
            إضافات متصفح فايرفوكس (WebExtensions)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            مثبّتة: {installedCount} · مفعلة حالياً: {activeCount} — كل تغيير يظهر مباشرة داخل محاكي أندرويد.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن إضافة..."
            aria-label="ابحث في الإضافات"
            className="w-full pr-9 pl-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-ember-600"
          />
        </div>
      </div>

      {/* Category Filter Segmented Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              category === cat.id
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-2">
          <Puzzle className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            لا توجد إضافات مطابقة لبحثك
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
            className="text-xs font-semibold text-ember-600 hover:underline cursor-pointer"
          >
            عرض جميع الإضافات
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((ext) => (
            <article
              key={ext.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                      {ext.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                      <span>{ext.author}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">v{ext.version}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        {ext.rating}
                      </span>
                    </p>
                  </div>

                  {ext.installed && (
                    <button
                      type="button"
                      dir="ltr"
                      role="switch"
                      aria-checked={ext.enabled}
                      aria-label={`تفعيل أو تعطيل ${ext.name}`}
                      onClick={() => onToggleEnable(ext.id)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        ext.enabled ? 'bg-ember-600' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                          ext.enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {ext.summary}
                </p>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  الصلاحيات المطلوبة:{' '}
                  <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300" dir="ltr">
                    {ext.permissions.join(', ')}
                  </span>
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {ext.usersLabel}
                </span>

                {ext.installed ? (
                  <button
                    type="button"
                    onClick={() => onToggleInstall(ext.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>إزالة الإضافة</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleInstall(ext.id)}
                    className="px-4 py-1.5 rounded-lg bg-ember-600 hover:bg-ember-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    تثبيت في المتصفح
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
