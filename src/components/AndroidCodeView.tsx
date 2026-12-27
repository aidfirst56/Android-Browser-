import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderArchive, Layers } from 'lucide-react';
import { ExtensionItem, GeckoChannel, ProjectConfig, ThreadCount } from '../types/browser';
import { generateAndroidProjectFiles } from '../utils/androidCodeGenerator';
import { sanitizePackageName } from '../utils/browserLogic';

interface AndroidCodeViewProps {
  config: ProjectConfig;
  extensions: ExtensionItem[];
  onUpdateConfig: (patch: Partial<ProjectConfig>) => void;
  onExportZip: () => void;
  isExporting: boolean;
}

const ARCH_LAYERS = [
  {
    index: '01',
    title: 'واجهة أندرويد (Kotlin & Material 3)',
    detail: 'إدارة التبويبات وشريط العنوان السفلي ووضع القراءة والتبديل للوضع الخاص.',
  },
  {
    index: '02',
    title: 'نواة فايرفوكس (Mozilla GeckoView)',
    detail: 'محرك عرض مستقل مع حجب تتبع صارم وعزل الكوكيز ووضع HTTPS-Only.',
  },
  {
    index: '03',
    title: 'مضيف الإضافات (WebExtensions API)',
    detail: 'تشغيل إضافات حقيقية مثل uBlock Origin وإضافة التقاط روابط الفيديو المدمجة.',
  },
  {
    index: '04',
    title: 'مشغل الفيديو المخصص (Media3 / ExoPlayer)',
    detail: 'إيماءات السطوع والصوت والتمرير والسرعة والأبعاد وتشغيل الخلفية.',
  },
  {
    index: '05',
    title: 'خدمة التحميل المتوازي (OkHttp Range)',
    detail: 'تقسيم الملف إلى 4 أو 8 أو 16 جزءاً متوازياً في Foreground Service.',
  },
];

export function AndroidCodeView({
  config,
  extensions,
  onUpdateConfig,
  onExportZip,
  isExporting,
}: AndroidCodeViewProps) {
  const files = useMemo(
    () => generateAndroidProjectFiles(config, extensions),
    [config, extensions],
  );
  const [selectedPath, setSelectedPath] = useState<string>(files[0].path);
  const [copied, setCopied] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadSingleFile = () => {
    const fileName = activeFile.path.split('/').pop() ?? 'file.txt';
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100">
            معمارية المشروع وكود أندرويد (GeckoView)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            عدّل إعدادات مشروعك بالأسفل ليتحدث كود Kotlin وGradle وملفات إضافة WebExtension فوراً.
          </p>
        </div>

        <button
          type="button"
          onClick={onExportZip}
          disabled={isExporting}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-ember-600 hover:bg-ember-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <FolderArchive className="w-4 h-4" />
          <span>{isExporting ? 'جارٍ إنشاء الحزمة...' : 'تحميل مشروع Android (ZIP)'}</span>
        </button>
      </div>

      {/* 5-Layer Architecture Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-ember-600" />
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            طبقات النظام الخمس لبناء المتصفح
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 divide-y sm:divide-y-0 divide-slate-100 dark:divide-slate-800">
          {ARCH_LAYERS.map((layer) => (
            <div key={layer.index} className="pt-3 sm:pt-0 space-y-1">
              <span dir="ltr" className="inline-block font-mono text-xs font-semibold text-ember-600 tabular-nums">
                {layer.index}.
              </span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                {layer.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {layer.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Project Configurator Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="cfg-app-name" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            اسم التطبيق
          </label>
          <input
            id="cfg-app-name"
            type="text"
            value={config.appName}
            onChange={(e) => onUpdateConfig({ appName: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-ember-600"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cfg-pkg-name" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            معرّف الحزمة (Package Name)
          </label>
          <input
            id="cfg-pkg-name"
            type="text"
            dir="ltr"
            value={config.packageName}
            onChange={(e) => onUpdateConfig({ packageName: sanitizePackageName(e.target.value) })}
            className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-ember-600"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cfg-channel" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            قناة محرك GeckoView
          </label>
          <select
            id="cfg-channel"
            value={config.geckoChannel}
            onChange={(e) => onUpdateConfig({ geckoChannel: e.target.value as GeckoChannel })}
            className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <option value="release">release (مستقر)</option>
            <option value="beta">beta (تجريبي)</option>
            <option value="nightly">nightly (يومي)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cfg-threads" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            مسارات التحميل الافتراضية
          </label>
          <select
            id="cfg-threads"
            value={config.defaultThreads}
            onChange={(e) => onUpdateConfig({ defaultThreads: Number(e.target.value) as ThreadCount })}
            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <option value={4}>4 مسارات</option>
            <option value={8}>8 مسارات</option>
            <option value={16}>16 مساراً</option>
          </select>
        </div>
      </div>

      {/* File Tree + Code Viewer */}
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] bg-slate-950 text-slate-100 rounded-xl overflow-hidden border border-slate-800">
        {/* File Tree */}
        <div className="border-b lg:border-b-0 lg:border-l border-slate-800 p-3 space-y-1 max-h-[300px] lg:max-h-[560px] overflow-y-auto slim-scroll">
          <p className="px-2 py-1.5 text-xs font-semibold text-slate-400">
            ملفات المشروع ({files.length})
          </p>
          {files.map((file) => {
            const isSelected = file.path === activeFile.path;
            const shortName = file.path.split('/').pop();
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedPath(file.path)}
                className={`w-full text-right px-2.5 py-2 rounded-lg transition-colors flex flex-col gap-0.5 cursor-pointer ${
                  isSelected
                    ? 'bg-ember-600/20 text-ember-400'
                    : 'text-slate-300 hover:bg-slate-900'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-mono font-medium truncate" dir="ltr">
                  <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{shortName}</span>
                </span>
                <span className="text-[11px] text-slate-500 truncate">{file.description}</span>
              </button>
            );
          })}
        </div>

        {/* Code Display */}
        <div className="flex flex-col min-w-0">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-900/70">
            <p className="text-xs font-mono text-slate-300 truncate" dir="ltr">
              {activeFile.path}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSingleFile}
                aria-label="تحميل هذا الملف"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل</span>
              </button>
            </div>
          </div>

          <pre
            dir="ltr"
            data-testid="generated-code-preview"
            className="flex-1 p-5 overflow-auto max-h-[500px] text-xs leading-6 font-mono text-slate-200 slim-scroll text-left"
          >
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
