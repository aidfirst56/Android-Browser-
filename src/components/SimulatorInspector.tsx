import { Shield, Sparkles, SlidersHorizontal, Play, Download, Code2 } from 'lucide-react';
import {
  ExtensionItem,
  PrivacyStats,
  ProjectConfig,
  ThreadCount,
  WorkspaceView,
} from '../types/browser';
import { formatSizeMb } from '../utils/browserLogic';

interface SimulatorInspectorProps {
  config: ProjectConfig;
  extensions: ExtensionItem[];
  privacyStats: PrivacyStats;
  onUpdateConfig: (patch: Partial<ProjectConfig>) => void;
  onToggleExtension: (id: string) => void;
  onOpenSampleVideo: () => void;
  onNavigateView: (view: WorkspaceView) => void;
}

const THREAD_CHOICES: ThreadCount[] = [4, 8, 16];

export function SimulatorInspector({
  config,
  extensions,
  privacyStats,
  onUpdateConfig,
  onToggleExtension,
  onOpenSampleVideo,
  onNavigateView,
}: SimulatorInspectorProps) {
  const quickExtensions = extensions.filter((e) =>
    ['ublock', 'dark_reader', 'video_sniffer', 'sponsorblock'].includes(e.effectKey),
  );

  return (
    <aside className="space-y-4">
      {/* Intro Heading */}
      <div className="space-y-1.5">
        <h1 className="font-display text-2xl lg:text-[28px] font-bold text-slate-900 dark:text-slate-100 leading-tight">
          جرّب متصفحك المبني على GeckoView قبل تصدير الكود
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          تحكم مباشرة في حماية الخصوصية وإضافات WebExtensions ومشغل الفيديو المخصص وإعدادات التحميل المتوازي، ثم صدّر مشروع أندرويد جاهزاً للبناء.
        </p>
      </div>

      {/* Live Privacy Metrics Row (unboxed clean dividers) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-ember-600" />
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              ملخص درع الخصوصية والسرعة
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {config.trackingProtection === 'strict' ? 'حماية صارمة' : 'حماية قياسية'}
          </span>
        </div>

        <div className="grid grid-cols-3 divide-x divide-x-reverse divide-slate-200 dark:divide-slate-800 text-center">
          <div className="px-2">
            <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {privacyStats.trackersBlocked}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">متتبع محجوب</p>
          </div>
          <div className="px-2">
            <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {privacyStats.adsBlocked}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">إعلان محجوب</p>
          </div>
          <div className="px-2">
            <p dir="ltr" className="font-mono text-xl font-bold tabular-nums text-ember-600">
              {formatSizeMb(privacyStats.dataSavedMb)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">بيانات موفرة</p>
          </div>
        </div>
      </div>

      {/* Quick Core Engine & Extensions Switcher */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-slate-700 dark:text-slate-300" />
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            إعدادات فورية تنعكس داخل المحاكي
          </h2>
        </div>

        <div className="space-y-2.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block">
            مستوى الحماية من التتبع
          </label>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => onUpdateConfig({ trackingProtection: 'strict' })}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                config.trackingProtection === 'strict'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              صارم (موصى به)
            </button>
            <button
              type="button"
              onClick={() => onUpdateConfig({ trackingProtection: 'standard' })}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                config.trackingProtection === 'standard'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              قياسي
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block">
            عدد مسارات التحميل الافتراضي
          </label>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {THREAD_CHOICES.map((threads) => (
              <button
                key={threads}
                type="button"
                onClick={() => onUpdateConfig({ defaultThreads: threads })}
                className={`py-2 text-xs font-semibold tabular-nums rounded-md transition-colors cursor-pointer ${
                  config.defaultThreads === threads
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {threads === 16 ? '16 مساراً' : `${threads} مسارات`}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              إضافات سريعة (WebExtensions)
            </span>
            <button
              type="button"
              onClick={() => onNavigateView('extensions')}
              className="text-xs font-medium text-ember-600 hover:underline cursor-pointer"
            >
              كل الإضافات
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {quickExtensions.map((ext) => (
              <div key={ext.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {ext.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {ext.effectKey === 'ublock' && 'يخفي إعلانات الصفحات داخل المحاكي'}
                    {ext.effectKey === 'dark_reader' && 'يبدّل مظهر الصفحات للوضع الليلي'}
                    {ext.effectKey === 'video_sniffer' && 'يُظهر زر التقاط الفيديو الفوري'}
                    {ext.effectKey === 'sponsorblock' && 'يتخطى المقاطع الدعائية تلقائياً'}
                  </p>
                </div>
                <button
                  type="button"
                  dir="ltr"
                  role="switch"
                  aria-checked={ext.enabled && ext.installed}
                  aria-label={`تبديل إضافة ${ext.name}`}
                  onClick={() => onToggleExtension(ext.id)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    ext.enabled && ext.installed ? 'bg-ember-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                      ext.enabled && ext.installed ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Direct Action Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={onOpenSampleVideo}
          className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5" />
          <span>تشغيل المشغل</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigateView('downloads')}
          className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>مدير التنزيلات</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigateView('code')}
          className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>ملفات Kotlin</span>
        </button>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-ember-600 shrink-0" />
        <span>جميع التغييرات تحفظ محلياً وتنعكس تلقائياً في الكود المصدري عند التصدير.</span>
      </p>
    </aside>
  );
}
