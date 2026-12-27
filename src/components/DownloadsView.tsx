import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Pause,
  Play,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  DownloadTask,
  ThreadCount,
  VideoAsset,
  VideoQuality,
} from '../types/browser';
import {
  formatEta,
  formatSizeMb,
  getOverallDownloadProgress,
} from '../utils/browserLogic';

interface DownloadsViewProps {
  downloads: DownloadTask[];
  videos: VideoAsset[];
  defaultThreads: ThreadCount;
  onPauseToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onClearCompleted: () => void;
  onAddCustomDownload: (params: {
    title: string;
    url: string;
    quality: VideoQuality;
    threads: ThreadCount;
    sizeMb: number;
  }) => void;
  onPlayVideoId: (videoId: string) => void;
  onQuickDownloadVideo: (video: VideoAsset) => void;
}

const QUALITY_SIZES: Record<VideoQuality, number> = {
  '360p': 22.5,
  '720p': 64.0,
  '1080p': 138.0,
  '4K': 320.0,
  mp3: 6.4,
};

export function DownloadsView({
  downloads,
  videos,
  defaultThreads,
  onPauseToggle,
  onRemove,
  onClearCompleted,
  onAddCustomDownload,
  onPlayVideoId,
  onQuickDownloadVideo,
}: DownloadsViewProps) {
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [showNewForm, setShowNewForm] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customQuality, setCustomQuality] = useState<VideoQuality>('1080p');
  const [customThreads, setCustomThreads] = useState<ThreadCount>(defaultThreads);
  const [formError, setFormError] = useState('');

  const activeDownloads = downloads.filter((d) => d.status === 'downloading' || d.status === 'paused');
  const completedDownloads = downloads.filter((d) => d.status === 'completed');
  const totalSpeedMbps = downloads
    .filter((d) => d.status === 'downloading')
    .reduce((acc, d) => acc + d.speedMbps, 0);

  const visibleDownloads =
    filter === 'active'
      ? activeDownloads
      : filter === 'completed'
        ? completedDownloads
        : downloads;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = customUrl.trim();
    if (!trimmedUrl) {
      setFormError('يرجى إدخال رابط الفيديو أو الصفحة أولاً.');
      return;
    }
    setFormError('');
    onAddCustomDownload({
      title: customTitle.trim() || trimmedUrl.replace(/^https?:\/\//, '').slice(0, 48),
      url: trimmedUrl.startsWith('http') ? trimmedUrl : `https://${trimmedUrl}`,
      quality: customQuality,
      threads: customThreads,
      sizeMb: QUALITY_SIZES[customQuality],
    });
    setCustomUrl('');
    setCustomTitle('');
    setShowNewForm(false);
  };

  return (
    <section className="max-w-6xl mx-auto space-y-6">
      {/* Header & Primary Action */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100">
            مدير التحميل فائق السرعة
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            تقسيم الملفات عبر اتصالات متوازية (HTTP Range) مع إيقاف واستكمال فوري.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-ember-600 hover:bg-ember-700 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة رابط تحميل</span>
        </button>
      </div>

      {/* Add Custom Download Form */}
      {showNewForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="dl-url-input" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                رابط الفيديو
              </label>
              <input
                id="dl-url-input"
                type="text"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https://example.org/video.mp4"
                dir="ltr"
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-ember-600"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="dl-title-input" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                اسم الملف (اختياري)
              </label>
              <input
                id="dl-title-input"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="وثائقي الطبيعة 1080p"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-ember-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="space-y-1">
              <label htmlFor="dl-quality-select" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                الجودة
              </label>
              <select
                id="dl-quality-select"
                value={customQuality}
                onChange={(e) => setCustomQuality(e.target.value as VideoQuality)}
                className="px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="360p">360p (MP4)</option>
                <option value="720p">720p (MP4)</option>
                <option value="1080p">1080p (MP4)</option>
                <option value="4K">4K (WebM)</option>
                <option value="mp3">MP3 (صوت فقط)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="dl-threads-select" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                المسارات المتوازية
              </label>
              <select
                id="dl-threads-select"
                value={customThreads}
                onChange={(e) => setCustomThreads(Number(e.target.value) as ThreadCount)}
                className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value={4}>4 مسارات</option>
                <option value={8}>8 مسارات</option>
                <option value={16}>16 مساراً (أقصى سرعة)</option>
              </select>
            </div>

            <div className="flex items-end gap-2 mr-auto pt-4">
              <button
                type="button"
                onClick={() => {
                  setShowNewForm(false);
                  setFormError('');
                }}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold text-white bg-ember-600 hover:bg-ember-700 rounded-lg cursor-pointer"
              >
                بدء التنزيل متعدد المسارات
              </button>
            </div>
          </div>

          {formError && <p className="text-xs text-rose-600 font-medium">{formError}</p>}
        </form>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-x divide-x-reverse divide-slate-200 dark:divide-slate-800 p-3.5 sm:p-4 text-center">
        <div className="px-1.5 sm:px-3">
          <p dir="ltr" className="font-mono text-lg sm:text-2xl font-bold tabular-nums text-ember-600 whitespace-nowrap">
            {totalSpeedMbps.toFixed(1)} <span className="text-[11px] sm:text-xs font-medium">Mbps</span>
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">السرعة الحالية</p>
        </div>
        <div className="px-1.5 sm:px-3">
          <p className="font-mono text-lg sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {activeDownloads.length}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">تنزيلات نشطة</p>
        </div>
        <div className="px-1.5 sm:px-3">
          <p className="font-mono text-lg sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {completedDownloads.length}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">ملفات مكتملة</p>
        </div>
      </div>

      {/* Filter Tabs + Quick Demo Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
          {[
            { id: 'all', label: `الكل (${downloads.length})` },
            { id: 'active', label: `نشطة (${activeDownloads.length})` },
            { id: 'completed', label: `مكتملة (${completedDownloads.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as 'all' | 'active' | 'completed')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onQuickDownloadVideo(videos[0])}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ember-600 hover:underline cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>اختبار تحميل فيديو فوري</span>
          </button>
          {completedDownloads.length > 0 && (
            <button
              type="button"
              onClick={onClearCompleted}
              className="text-xs text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              مسح المكتملة
            </button>
          )}
        </div>
      </div>

      {/* Downloads Queue List */}
      {visibleDownloads.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-3">
          <Download className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            قائمة التنزيلات فارغة في هذا القسم
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ابدأ بتحميل فيديو من المحاكي أو أضف رابطاً مباشراً لاختبار التحميل المتوازي.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visibleDownloads.map((task) => {
            const pct = getOverallDownloadProgress(task);
            const isDone = task.status === 'completed';
            return (
              <article
                key={task.id}
                data-testid="download-task-row"
                data-status={task.status}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 md:p-5 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    {task.thumbnail && (
                      <div className="w-20 h-12 rounded-lg overflow-hidden bg-slate-800 shrink-0 hidden sm:block">
                        <img
                          src={task.thumbnail}
                          alt={task.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {task.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap tabular-nums">
                        <span dir="ltr" className="font-mono">{task.quality} · {task.format}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.threadCount === 16 ? '16 مساراً' : `${task.threadCount} مسارات`}</span>
                        <span aria-hidden="true">·</span>
                        <span dir="ltr" className="font-mono">
                          {formatSizeMb(task.downloadedMb)} / {formatSizeMb(task.totalSizeMb)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isDone && task.videoId && (
                      <button
                        type="button"
                        onClick={() => onPlayVideoId(task.videoId!)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>تشغيل</span>
                      </button>
                    )}

                    {!isDone && (
                      <button
                        type="button"
                        onClick={() => onPauseToggle(task.id)}
                        aria-label={task.status === 'downloading' ? `إيقاف مؤقت ${task.title}` : `استكمال ${task.title}`}
                        className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {task.status === 'downloading' ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4 text-ember-600" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onRemove(task.id)}
                      aria-label={`حذف ${task.title}`}
                      className="min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Parallel Segment Bars Visualizer */}
                <div className="space-y-1.5">
                  <div
                    className="grid gap-1"
                    style={{ gridTemplateColumns: `repeat(${task.threadCount}, minmax(0, 1fr))` }}
                    aria-label="تقدم أجزاء التحميل المتوازية"
                  >
                    {task.segments.map((seg) => (
                      <div
                        key={seg.index}
                        className="h-2 rounded-sm bg-slate-100 dark:bg-slate-800 overflow-hidden"
                      >
                        <div
                          className={`h-full ${
                            isDone
                              ? 'bg-emerald-500'
                              : task.status === 'paused'
                                ? 'bg-amber-500'
                                : 'bg-ember-600'
                          }`}
                          style={{ width: `${seg.progress}%` }}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      {isDone ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700 dark:text-emerald-400 font-sans font-semibold">
                            مكتمل 100%
                          </span>
                        </>
                      ) : task.status === 'paused' ? (
                        <span className="text-amber-600 font-sans font-semibold">متوقف مؤقتاً ({pct}%)</span>
                      ) : (
                        <span className="text-slate-700 dark:text-slate-300 font-sans font-semibold">
                          جارٍ التحميل · {pct}%
                        </span>
                      )}
                    </span>

                    {!isDone && (
                      <span>
                        {task.status === 'downloading' ? (
                          <>
                            <span dir="ltr" className="inline-block font-mono">{task.speedMbps.toFixed(1)} Mbps</span>
                            <span> · المتبقي {formatEta(task.etaSec)}</span>
                          </>
                        ) : (
                          'جاهز للاستكمال'
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
