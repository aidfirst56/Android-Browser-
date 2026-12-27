import { WorkspaceView } from '../types/browser';

interface TopBarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  activeDownloadsCount: number;
  onExportProject: () => void;
  isExporting: boolean;
}

const NAV_ITEMS: Array<{ id: WorkspaceView; label: string }> = [
  { id: 'simulator', label: 'المحاكي' },
  { id: 'extensions', label: 'الإضافات' },
  { id: 'downloads', label: 'التنزيلات' },
  { id: 'code', label: 'كود أندرويد' },
];

export function TopBar({
  activeView,
  onSelectView,
  activeDownloadsCount,
  onExportProject,
  isExporting,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Brand wordmark only */}
        <button
          type="button"
          onClick={() => onSelectView('simulator')}
          className="font-display text-lg md:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember-600 rounded"
        >
          بناء متصفح أندرويد
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav aria-label="التنقل الرئيسي" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember-600 rounded ${
                  isActive
                    ? 'text-ember-600 dark:text-ember-500'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'downloads' && activeDownloadsCount > 0 && (
                  <span className="mr-1.5 text-xs font-mono tabular-nums text-ember-600 dark:text-ember-500">
                    ({activeDownloadsCount})
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-ember-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: One primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onExportProject}
            disabled={isExporting}
            className="px-4 py-2 text-sm font-semibold text-white bg-ember-600 hover:bg-ember-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-ember-600"
          >
            {isExporting ? 'جارٍ التجهيز...' : 'تصدير المشروع'}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="تنقل الجوال"
        className="md:hidden grid grid-cols-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`min-h-[44px] px-1 text-xs font-medium whitespace-nowrap transition-colors border-b-2 ${
                isActive
                  ? 'border-ember-600 text-ember-600 dark:text-ember-500'
                  : 'border-transparent text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
              {item.id === 'downloads' && activeDownloadsCount > 0 ? ` (${activeDownloadsCount})` : ''}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
