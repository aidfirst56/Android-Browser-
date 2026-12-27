import { useCallback, useEffect, useState } from 'react';
import JSZip from 'jszip';
import { Moon, Sun } from 'lucide-react';
import {
  BrowserTab,
  DownloadTask,
  ExtensionItem,
  HistoryEntry,
  PrivacyStats,
  ProjectConfig,
  ThreadCount,
  VideoAsset,
  VideoQuality,
  WorkspaceView,
} from './types/browser';
import {
  DEFAULT_PROJECT_CONFIG,
  INITIAL_BOOKMARKS,
  INITIAL_DOWNLOADS,
  INITIAL_EXTENSIONS,
  INITIAL_PRIVACY_STATS,
  INITIAL_TABS,
  INITIAL_VIDEOS,
} from './data/seedData';
import {
  advanceDownloadTask,
  computeBlockDelta,
  createDownloadTask,
  mergePrivacyStats,
  normalizeBrowserInput,
} from './utils/browserLogic';
import { generateAndroidProjectFiles } from './utils/androidCodeGenerator';
import { TopBar } from './components/TopBar';
import { AndroidPhoneSimulator } from './components/AndroidPhoneSimulator';
import { SimulatorInspector } from './components/SimulatorInspector';
import { ExtensionsView } from './components/ExtensionsView';
import { DownloadsView } from './components/DownloadsView';
import { AndroidCodeView } from './components/AndroidCodeView';
import { DownloadQualityModal } from './components/DownloadQualityModal';

const STORAGE_KEY = 'arab_android_browser_builder_v1';

interface PersistedState {
  config: ProjectConfig;
  extensions: ExtensionItem[];
  privacyStats: PrivacyStats;
  downloads: DownloadTask[];
  history: HistoryEntry[];
  darkTheme: boolean;
}

function loadPersistedState(): Partial<PersistedState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedState>;
  } catch {
    return {};
  }
}

export default function App() {
  const initialSaved = loadPersistedState();

  const [activeView, setActiveView] = useState<WorkspaceView>('simulator');
  const [darkTheme, setDarkTheme] = useState<boolean>(initialSaved.darkTheme ?? false);
  const [config, setConfig] = useState<ProjectConfig>({
    ...DEFAULT_PROJECT_CONFIG,
    ...(initialSaved.config ?? {}),
  });
  const [extensions, setExtensions] = useState<ExtensionItem[]>(
    initialSaved.extensions && initialSaved.extensions.length > 0
      ? initialSaved.extensions
      : INITIAL_EXTENSIONS,
  );
  const [tabs, setTabs] = useState<BrowserTab[]>(INITIAL_TABS);
  const [activeTabId, setActiveTabId] = useState<string>(INITIAL_TABS[0].id);
  const [history, setHistory] = useState<HistoryEntry[]>(initialSaved.history ?? []);
  const [privacyStats, setPrivacyStats] = useState<PrivacyStats>(
    initialSaved.privacyStats ?? INITIAL_PRIVACY_STATS,
  );
  const [downloads, setDownloads] = useState<DownloadTask[]>(
    initialSaved.downloads && initialSaved.downloads.length > 0
      ? initialSaved.downloads
      : INITIAL_DOWNLOADS,
  );
  const [activePlayerVideoId, setActivePlayerVideoId] = useState<string | null>(null);
  const [downloadModalVideo, setDownloadModalVideo] = useState<VideoAsset | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  // Sync Tailwind v4 dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkTheme);
  }, [darkTheme]);

  // Persist user preferences & queues in localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        config,
        extensions,
        privacyStats,
        downloads,
        history,
        darkTheme,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota failures
    }
  }, [config, extensions, privacyStats, downloads, history, darkTheme]);

  const hasActiveDownloads = downloads.some((d) => d.status === 'downloading');

  // Live multi-threaded download progression loop
  useEffect(() => {
    if (!hasActiveDownloads) return;

    let tick = 1;
    const timer = window.setInterval(() => {
      tick += 1;
      setDownloads((prev) =>
        prev.map((task) =>
          task.status === 'downloading' ? advanceDownloadTask(task, 0.5, tick) : task,
        ),
      );
    }, 500);

    return () => window.clearInterval(timer);
  }, [hasActiveDownloads]);

  const handleUpdateConfig = useCallback((patch: Partial<ProjectConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleExtensionEnable = useCallback((id: string) => {
    setExtensions((prev) =>
      prev.map((ext) => {
        if (ext.id !== id) return ext;
        if (!ext.installed) {
          return { ...ext, installed: true, enabled: true };
        }
        return { ...ext, enabled: !ext.enabled };
      }),
    );
  }, []);

  const handleToggleExtensionInstall = useCallback(
    (id: string) => {
      setExtensions((prev) =>
        prev.map((ext) => {
          if (ext.id !== id) return ext;
          const nextInstalled = !ext.installed;
          showNotice(nextInstalled ? `تم تثبيت ${ext.name}` : `تمت إزالة ${ext.name}`);
          return { ...ext, installed: nextInstalled, enabled: nextInstalled };
        }),
      );
    },
    [showNotice],
  );

  const handleNavigate = useCallback(
    (rawInput: string) => {
      const parsed = normalizeBrowserInput(rawInput);
      const delta = computeBlockDelta(parsed.pageKind, config, extensions);

      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== activeTabId) return tab;
          return {
            ...tab,
            title: parsed.title,
            url: parsed.url,
            pageKind: parsed.pageKind,
            searchQuery: parsed.searchQuery,
            readerMode: false,
            trackersBlockedOnTab: tab.trackersBlockedOnTab + delta.trackers,
            adsBlockedOnTab: tab.adsBlockedOnTab + delta.ads,
          };
        }),
      );

      if (delta.trackers > 0 || delta.ads > 0) {
        setPrivacyStats((prev) => mergePrivacyStats(prev, delta));
      }

      const activeTab = tabs.find((t) => t.id === activeTabId);
      if (!activeTab?.isPrivate && parsed.pageKind !== 'home') {
        setHistory((prev) => [
          {
            id: `hist-${Date.now()}`,
            title: parsed.title,
            url: parsed.url,
            visitedAt: Date.now(),
            pageKind: parsed.pageKind,
          },
          ...prev.slice(0, 29),
        ]);
      }
    },
    [activeTabId, config, extensions, tabs],
  );

  const handleNewTab = useCallback((isPrivate: boolean) => {
    const newId = `tab-${Date.now()}`;
    const newTab: BrowserTab = {
      id: newId,
      title: isPrivate ? 'تبويب خاص جديد' : 'الصفحة الرئيسية',
      url: 'about:home',
      pageKind: 'home',
      isPrivate,
      readerMode: false,
      trackersBlockedOnTab: 0,
      adsBlockedOnTab: 0,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newId);
    setActivePlayerVideoId(null);
  }, []);

  const handleCloseTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((t) => t.id !== id);
        if (activeTabId === id) {
          setActiveTabId(next[0].id);
        }
        return next;
      });
    },
    [activeTabId],
  );

  const handleToggleReaderMode = useCallback(() => {
    setTabs((prev) =>
      prev.map((tab) => (tab.id === activeTabId ? { ...tab, readerMode: !tab.readerMode } : tab)),
    );
  }, [activeTabId]);

  const handleStartDownload = useCallback(
    (
      video: VideoAsset,
      quality: VideoQuality,
      sizeMb: number,
      format: string,
      threads: ThreadCount,
    ) => {
      const task = createDownloadTask({
        id: `dl-${Date.now()}`,
        videoId: video.id,
        title: video.title,
        sourceUrl: video.sourceUrl,
        thumbnail: video.thumbnail,
        quality,
        format,
        totalSizeMb: sizeMb,
        threadCount: threads,
      });
      setDownloads((prev) => [task, ...prev]);
      setDownloadModalVideo(null);
      showNotice(`بدأ التحميل بـ ${threads} مسارات متوازية`);
    },
    [showNotice],
  );

  const handleAddCustomDownload = useCallback(
    (params: {
      title: string;
      url: string;
      quality: VideoQuality;
      threads: ThreadCount;
      sizeMb: number;
    }) => {
      const task = createDownloadTask({
        id: `dl-${Date.now()}`,
        title: params.title,
        sourceUrl: params.url,
        quality: params.quality,
        format: params.quality === 'mp3' ? 'MP3' : params.quality === '4K' ? 'WebM' : 'MP4',
        totalSizeMb: params.sizeMb,
        threadCount: params.threads,
      });
      setDownloads((prev) => [task, ...prev]);
      showNotice(`تمت إضافة "${params.title}" إلى قائمة التحميل`);
    },
    [showNotice],
  );

  const handleExportProjectZip = useCallback(async () => {
    setIsExporting(true);
    try {
      const zip = new JSZip();
      const files = generateAndroidProjectFiles(config, extensions);
      for (const file of files) {
        zip.file(file.path, file.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${config.packageName.replace(/\./g, '-')}-starter.zip`;
      a.click();
      URL.revokeObjectURL(url);
      showNotice('تم تصدير حزمة مشروع أندرويد (ZIP) بنجاح');
    } catch {
      showNotice('تعذر إنشاء ملف ZIP، يرجى المحاولة مرة أخرى');
    } finally {
      setIsExporting(false);
    }
  }, [config, extensions, showNotice]);

  const activeDownloadsCount = downloads.filter((d) => d.status === 'downloading').length;

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f5f7] dark:bg-[#0d121c] text-slate-900 dark:text-slate-100 transition-colors">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        activeDownloadsCount={activeDownloadsCount}
        onExportProject={handleExportProjectZip}
        isExporting={isExporting}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8 py-5 md:py-6">
        {activeView === 'simulator' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_430px] gap-8 lg:gap-12 items-start">
            <SimulatorInspector
              config={config}
              extensions={extensions}
              privacyStats={privacyStats}
              onUpdateConfig={handleUpdateConfig}
              onToggleExtension={handleToggleExtensionEnable}
              onOpenSampleVideo={() => setActivePlayerVideoId(INITIAL_VIDEOS[0].id)}
              onNavigateView={setActiveView}
            />

            <AndroidPhoneSimulator
              config={config}
              tabs={tabs}
              activeTabId={activeTabId}
              videos={INITIAL_VIDEOS}
              extensions={extensions}
              bookmarks={INITIAL_BOOKMARKS}
              history={history}
              privacyStats={privacyStats}
              activePlayerVideoId={activePlayerVideoId}
              activeDownloadsCount={activeDownloadsCount}
              onSelectTab={(id) => {
                setActiveTabId(id);
                setActivePlayerVideoId(null);
              }}
              onNewTab={handleNewTab}
              onCloseTab={handleCloseTab}
              onNavigate={handleNavigate}
              onToggleReaderMode={handleToggleReaderMode}
              onOpenPlayer={(video) => setActivePlayerVideoId(video.id)}
              onClosePlayer={() => setActivePlayerVideoId(null)}
              onRequestDownload={(video) => setDownloadModalVideo(video)}
              onUpdateConfig={handleUpdateConfig}
              onToggleExtension={handleToggleExtensionEnable}
              onOpenDownloadsView={() => setActiveView('downloads')}
              onOpenExtensionsView={() => setActiveView('extensions')}
            />
          </div>
        )}

        {activeView === 'extensions' && (
          <ExtensionsView
            extensions={extensions}
            onToggleInstall={handleToggleExtensionInstall}
            onToggleEnable={handleToggleExtensionEnable}
          />
        )}

        {activeView === 'downloads' && (
          <DownloadsView
            downloads={downloads}
            videos={INITIAL_VIDEOS}
            defaultThreads={config.defaultThreads}
            onPauseToggle={(id) =>
              setDownloads((prev) =>
                prev.map((d) =>
                  d.id === id
                    ? { ...d, status: d.status === 'downloading' ? 'paused' : 'downloading' }
                    : d,
                ),
              )
            }
            onRemove={(id) => setDownloads((prev) => prev.filter((d) => d.id !== id))}
            onClearCompleted={() =>
              setDownloads((prev) => prev.filter((d) => d.status !== 'completed'))
            }
            onAddCustomDownload={handleAddCustomDownload}
            onPlayVideoId={(videoId) => {
              setActivePlayerVideoId(videoId);
              setActiveView('simulator');
            }}
            onQuickDownloadVideo={(video) => setDownloadModalVideo(video)}
          />
        )}

        {activeView === 'code' && (
          <AndroidCodeView
            config={config}
            extensions={extensions}
            onUpdateConfig={handleUpdateConfig}
            onExportZip={handleExportProjectZip}
            isExporting={isExporting}
          />
        )}
      </main>

      {/* Quiet minimal footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-4 flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>بناء متصفح أندرويد — نواة GeckoView · إضافات WebExtensions</span>
          <button
            type="button"
            onClick={() => setDarkTheme((d) => !d)}
            className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            {darkTheme ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{darkTheme ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>
          </button>
        </div>
      </footer>

      {/* Download Quality Modal */}
      {downloadModalVideo && (
        <DownloadQualityModal
          video={downloadModalVideo}
          defaultThreads={config.defaultThreads}
          onConfirm={(quality, sizeMb, format, threads) =>
            handleStartDownload(downloadModalVideo, quality, sizeMb, format, threads)
          }
          onClose={() => setDownloadModalVideo(null)}
        />
      )}

      {/* Subtle transient notification */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shadow-lg"
        >
          {notice}
        </div>
      )}
    </div>
  );
}
