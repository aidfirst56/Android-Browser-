import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { ThreadCount, VideoAsset, VideoQuality } from '../types/browser';
import { formatSizeMb } from '../utils/browserLogic';

interface DownloadQualityModalProps {
  video: VideoAsset;
  defaultThreads: ThreadCount;
  onConfirm: (quality: VideoQuality, sizeMb: number, format: string, threads: ThreadCount) => void;
  onClose: () => void;
}

const THREAD_OPTIONS: ThreadCount[] = [4, 8, 16];

export function DownloadQualityModal({
  video,
  defaultThreads,
  onConfirm,
  onClose,
}: DownloadQualityModalProps) {
  const initialOption =
    video.availableQualities.find((q) => q.quality === '1080p') ?? video.availableQualities[0];
  const [selectedQuality, setSelectedQuality] = useState<VideoQuality>(initialOption.quality);
  const [threads, setThreads] = useState<ThreadCount>(defaultThreads);

  const activeSpec =
    video.availableQualities.find((q) => q.quality === selectedQuality) ?? initialOption;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dl-modal-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h3 id="dl-modal-title" className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              خيارات التحميل السريع
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
              {video.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التحميل"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
              الدقة والصيغة
            </p>
            <div className="grid grid-cols-1 gap-2">
              {video.availableQualities.map((option) => {
                const selected = option.quality === selectedQuality;
                return (
                  <button
                    key={option.quality}
                    type="button"
                    onClick={() => setSelectedQuality(option.quality)}
                    className={`flex items-center justify-between px-4 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer ${
                      selected
                        ? 'border-ember-600 bg-ember-50 dark:bg-ember-600/15 text-ember-700 dark:text-ember-500 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="font-mono tabular-nums">
                      {option.quality === 'mp3' ? 'صوت فقط (MP3)' : `${option.quality} · ${option.format}`}
                    </span>
                    <span className="font-mono tabular-nums text-xs">
                      {formatSizeMb(option.sizeMb)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                عدد مسارات التحميل المتوازية
              </p>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                HTTP Range
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {THREAD_OPTIONS.map((count) => {
                const selected = count === threads;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setThreads(count)}
                    className={`py-2.5 px-3 rounded-lg border text-sm font-semibold transition-colors cursor-pointer font-mono tabular-nums ${
                      selected
                        ? 'border-slate-900 dark:border-slate-100 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {count === 16 ? '16 مساراً' : `${count} مسارات`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => onConfirm(activeSpec.quality, activeSpec.sizeMb, activeSpec.format, threads)}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-ember-600 hover:bg-ember-700 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>بدء التحميل الآن</span>
          </button>
        </div>
      </div>
    </div>
  );
}
