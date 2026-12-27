import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Download,
  EyeOff,
  Globe,
  History,
  Lock,
  MoreVertical,
  Play,
  Plus,
  Puzzle,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Wifi,
  X,
} from 'lucide-react';
import {
  BookmarkItem,
  BrowserTab,
  ExtensionItem,
  HistoryEntry,
  PageKind,
  PrivacyStats,
  ProjectConfig,
  VideoAsset,
} from '../types/browser';
import { ARTICLE_CONTENT } from '../data/seedData';
import { formatDuration, isExtensionActive } from '../utils/browserLogic';
import { UCVideoPlayer } from './UCVideoPlayer';

interface AndroidPhoneSimulatorProps {
  config: ProjectConfig;
  tabs: BrowserTab[];
  activeTabId: string;
  videos: VideoAsset[];
  extensions: ExtensionItem[];
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  privacyStats: PrivacyStats;
  activePlayerVideoId: string | null;
  activeDownloadsCount: number;
  onSelectTab: (id: string) => void;
  onNewTab: (isPrivate: boolean) => void;
  onCloseTab: (id: string) => void;
  onNavigate: (rawInput: string) => void;
  onToggleReaderMode: () => void;
  onOpenPlayer: (video: VideoAsset) => void;
  onClosePlayer: () => void;
  onRequestDownload: (video: VideoAsset) => void;
  onUpdateConfig: (patch: Partial<ProjectConfig>) => void;
  onToggleExtension: (id: string) => void;
  onOpenDownloadsView: () => void;
  onOpenExtensionsView: () => void;
}

type SheetMode = 'none' | 'shield' | 'tabs' | 'menu' | 'extensions' | 'history';

export function AndroidPhoneSimulator({
  config,
  tabs,
  activeTabId,
  videos,
  extensions,
  bookmarks,
  history,
  privacyStats,
  activePlayerVideoId,
  activeDownloadsCount,
  onSelectTab,
  onNewTab,
  onCloseTab,
  onNavigate,
  onToggleReaderMode,
  onOpenPlayer,
  onClosePlayer,
  onRequestDownload,
  onUpdateConfig,
  onToggleExtension,
  onOpenDownloadsView,
  onOpenExtensionsView,
}: AndroidPhoneSimulatorProps) {
  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const [addressInput, setAddressInput] = useState(activeTab?.url ?? 'about:home');
  const [sheet, setSheet] = useState<SheetMode>('none');
  const [tabsFilter, setTabsFilter] = useState<'normal' | 'private'>(
    activeTab?.isPrivate ? 'private' : 'normal',
  );

  useEffect(() => {
    if (activeTab) {
      setAddressInput(activeTab.url === 'about:home' ? '' : activeTab.url);
    }
  }, [activeTab?.id, activeTab?.url]);

  const ublockOn = isExtensionActive(extensions, 'ublock');
  const darkReaderOn = isExtensionActive(extensions, 'dark_reader');
  const snifferOn = isExtensionActive(extensions, 'video_sniffer');
  const sponsorBlockOn = isExtensionActive(extensions, 'sponsorblock');
  const translatorOn = isExtensionActive(extensions, 'translator');

  const isDarkPage = darkReaderOn || activeTab?.isPrivate;
  const activeVideo = activePlayerVideoId
    ? videos.find((v) => v.id === activePlayerVideoId) ?? null
    : null;

  const handleSubmitUrl = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate(addressInput.trim() || 'about:home');
  };

  const quickNav = (pageKind: PageKind, targetUrl: string) => {
    setSheet('none');
    onNavigate(targetUrl || (pageKind === 'home' ? 'about:home' : ''));
  };

  const filteredTabs = tabs.filter((t) =>
    tabsFilter === 'private' ? t.isPrivate : !t.isPrivate,
  );

  return (
    <div className="flex justify-center">
      {/* Realistic Android Phone Chassis */}
      <div
        className="w-full max-w-[384px] h-[690px] rounded-[38px] bg-slate-900 p-[10px] shadow-2xl border border-slate-700/80 flex flex-col"
        data-testid="android-phone-frame"
        data-dark-reader={darkReaderOn ? 'true' : 'false'}
        data-ublock={ublockOn ? 'true' : 'false'}
        data-private={activeTab?.isPrivate ? 'true' : 'false'}
      >
        <div className="relative flex-1 rounded-[30px] overflow-hidden flex flex-col bg-white dark:bg-slate-950">
          {/* Android Status Bar */}
          <div
            className={`px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[11px] font-mono tabular-nums shrink-0 ${
              activeTab?.isPrivate
                ? 'bg-[#1c1030] text-violet-100'
                : isDarkPage
                  ? 'bg-slate-950 text-slate-200'
                  : 'bg-white text-slate-800'
            }`}
          >
            <span className="font-semibold">10:15</span>
            <div className="w-16 h-3.5 rounded-full bg-slate-900/90" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span>5G</span>
              <Wifi className="w-3 h-3" />
              <span>94%</span>
            </div>
          </div>

          {/* Browser Content Area */}
          <div
            className={`relative flex-1 overflow-y-auto slim-scroll transition-colors duration-200 ${
              activeTab?.isPrivate
                ? 'bg-[#160e26] text-violet-50'
                : isDarkPage
                  ? 'bg-slate-950 text-slate-100'
                  : 'bg-[#f8f9fb] text-slate-900'
            }`}
            data-testid="browser-viewport"
          >
            {/* Active extension translator notice */}
            {translatorOn && activeTab?.pageKind === 'article' && (
              <div className="mx-3 mt-3 px-3 py-2 rounded-lg bg-sky-500/15 border border-sky-500/30 text-xs text-sky-800 dark:text-sky-200 flex items-center justify-between">
                <span>تم تفعيل مترجم الويب الفوري محلياً</span>
                <span className="font-mono text-[10px]">AR</span>
              </div>
            )}

            {/* HOME / SPEED DIAL */}
            {activeTab?.pageKind === 'home' && (
              <div className="p-5 space-y-6">
                <div className="pt-4 text-center space-y-1.5">
                  <div
                    className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center ${
                      activeTab.isPrivate ? 'bg-violet-600/30 text-violet-200' : 'bg-ember-600/12 text-ember-600'
                    }`}
                  >
                    {activeTab.isPrivate ? <EyeOff className="w-6 h-6" /> : <Globe className="w-6 h-6" />}
                  </div>
                  <h2 className="font-display text-lg font-bold">
                    {activeTab.isPrivate ? 'تصفح خاص وآمن' : config.appName}
                  </h2>
                  <p className={`text-xs ${isDarkPage ? 'text-slate-400' : 'text-slate-500'}`}>
                    {activeTab.isPrivate
                      ? 'لا يتم حفظ السجل أو ملفات تعريف الارتباط بعد إغلاق التبويب.'
                      : 'نواة فايرفوكس GeckoView مع حماية تتبع وإضافات حقيقية.'}
                  </p>
                </div>

                {/* Speed Dial Shortcuts */}
                <div>
                  <p className={`text-xs font-semibold mb-3 ${isDarkPage ? 'text-slate-300' : 'text-slate-700'}`}>
                    الوصول السريع
                  </p>
                  <div className="grid grid-cols-4 gap-2.5">
                    {bookmarks.map((bm) => (
                      <button
                        key={bm.id}
                        type="button"
                        onClick={() => quickNav(bm.pageKind, bm.url)}
                        className="flex flex-col items-center gap-1.5 group cursor-pointer"
                      >
                        <span
                          className={`w-12 h-12 rounded-xl flex items-center justify-center text-xs font-bold border transition-colors ${
                            isDarkPage
                              ? 'bg-slate-900 border-slate-800 text-slate-100 group-hover:border-ember-500'
                              : 'bg-white border-slate-200 text-slate-800 group-hover:border-ember-600'
                          }`}
                        >
                          {bm.shortLabel}
                        </span>
                        <span className="text-[11px] truncate max-w-full">
                          {bm.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Featured Video Card */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className={`text-xs font-semibold ${isDarkPage ? 'text-slate-300' : 'text-slate-700'}`}>
                      مقترح للمشاهدة
                    </p>
                    <button
                      type="button"
                      onClick={() => quickNav('videos', 'https://videos.arabweb.example')}
                      className="text-xs text-ember-600 font-medium cursor-pointer"
                    >
                      عرض الكل
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPlayer(videos[0])}
                    className={`w-full text-right rounded-xl overflow-hidden border transition-colors cursor-pointer ${
                      isDarkPage ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="relative aspect-video bg-slate-800">
                      <img
                        src={videos[0].thumbnail}
                        alt={videos[0].title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex items-center justify-center">
                        <span className="w-11 h-11 rounded-full bg-ember-600/90 text-white flex items-center justify-center shadow-lg">
                          <Play className="w-5 h-5 mr-0.5" />
                        </span>
                      </div>
                      <span className="absolute bottom-2 left-2 text-[10px] font-mono tabular-nums text-white bg-black/75 px-1.5 py-0.5 rounded">
                        {formatDuration(videos[0].durationSec)}
                      </span>
                    </div>
                    <div className="p-3">
                      <p className="text-xs font-bold leading-snug line-clamp-2">{videos[0].title}</p>
                      <p className={`mt-1 text-[11px] ${isDarkPage ? 'text-slate-400' : 'text-slate-500'}`}>
                        {videos[0].channel} · {videos[0].viewsLabel}
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* VIDEO PORTAL */}
            {activeTab?.pageKind === 'videos' && (
              <div className="p-3.5 space-y-3.5 pb-16">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-sm font-bold">بوابة الفيديو العربية</h2>
                    <p className={`text-[11px] ${isDarkPage ? 'text-slate-400' : 'text-slate-500'}`}>
                      اضغط على أي فيديو لتشغيل مشغل UC المخصص
                    </p>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-ember-600 font-semibold">
                    {videos.length} مقاطع
                  </span>
                </div>

                {/* Ad Banner — visible ONLY when uBlock Origin is disabled! */}
                {!ublockOn && (
                  <div
                    data-testid="simulated-ad-banner"
                    className="p-3 rounded-lg bg-amber-100 dark:bg-amber-900/40 border border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold opacity-75">إعلان خارجي ممول</p>
                      <p className="text-xs font-bold truncate">فعّل إضافة uBlock Origin لحجب هذا الإعلان</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleExtension('ext-ublock')}
                      className="px-2.5 py-1 rounded bg-amber-900 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                    >
                      حجب
                    </button>
                  </div>
                )}

                <div className="space-y-3">
                  {videos.map((video) => (
                    <article
                      key={video.id}
                      className={`rounded-xl overflow-hidden border ${
                        isDarkPage ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onOpenPlayer(video)}
                        className="relative block w-full aspect-video bg-slate-800 cursor-pointer group"
                        aria-label={`تشغيل فيديو: ${video.title}`}
                      >
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/25 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                          <span className="w-11 h-11 rounded-full bg-ember-600/95 text-white flex items-center justify-center shadow-lg">
                            <Play className="w-5 h-5 mr-0.5" />
                          </span>
                        </div>
                        <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/80 text-white font-mono text-[10px] tabular-nums">
                          {formatDuration(video.durationSec)}
                        </span>
                      </button>

                      <div className="p-3 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-xs font-bold leading-snug line-clamp-2">
                            {video.title}
                          </h3>
                          <p className={`mt-1 text-[11px] ${isDarkPage ? 'text-slate-400' : 'text-slate-500'}`}>
                            {video.channel} · {video.publishedLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRequestDownload(video)}
                          aria-label={`تحميل سريع: ${video.title}`}
                          className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-ember-600 hover:bg-ember-50 dark:hover:bg-ember-600/15 shrink-0 cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* ARTICLE / READER MODE PAGE */}
            {activeTab?.pageKind === 'article' && (
              <article className={`p-4 space-y-4 ${activeTab.readerMode ? 'max-w-[34ch] mx-auto leading-loose' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] ${isDarkPage ? 'text-slate-400' : 'text-slate-500'}`}>
                    {ARTICLE_CONTENT.source} · {ARTICLE_CONTENT.readTime}
                  </span>
                  <button
                    type="button"
                    onClick={onToggleReaderMode}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                      activeTab.readerMode
                        ? 'bg-ember-600 text-white'
                        : isDarkPage
                          ? 'bg-slate-800 text-slate-200'
                          : 'bg-slate-200 text-slate-800'
                    }`}
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>{activeTab.readerMode ? 'وضع القراءة مفعل' : 'وضع القراءة'}</span>
                  </button>
                </div>

                <h2 className="font-display text-lg font-bold leading-snug">
                  {activeTab.title !== 'معمارية GeckoView وتطوير الإضافات' && activeTab.url !== 'https://news.arabweb.example/geckoview'
                    ? activeTab.title
                    : ARTICLE_CONTENT.title}
                </h2>

                {!activeTab.readerMode && (
                  <div className="rounded-xl overflow-hidden aspect-video bg-slate-800">
                    <img
                      src={ARTICLE_CONTENT.heroImage}
                      alt={ARTICLE_CONTENT.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                {!ublockOn && !activeTab.readerMode && (
                  <div
                    data-testid="simulated-ad-banner"
                    className="p-2.5 rounded-lg bg-amber-100 dark:bg-amber-900/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-950 dark:text-amber-100"
                  >
                    إعلان متتبع ظاهر لأن uBlock Origin غير مفعل.
                  </div>
                )}

                <div className="space-y-3 text-xs leading-6">
                  {ARTICLE_CONTENT.paragraphs.map((p, idx) => (
                    <p key={idx} className={isDarkPage ? 'text-slate-300' : 'text-slate-700'}>
                      {p}
                    </p>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenPlayer(videos[1])}
                  className="w-full py-2.5 px-3 rounded-lg bg-ember-600 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>مشاهدة الشرح في مشغل الفيديو</span>
                </button>
              </article>
            )}

            {/* SEARCH RESULTS */}
            {activeTab?.pageKind === 'search' && (
              <div className="p-4 space-y-3.5">
                <p className={`text-xs ${isDarkPage ? 'text-slate-400' : 'text-slate-500'}`}>
                  نتائج بحث خاصة لـ «{activeTab.searchQuery || 'GeckoView'}»
                </p>
                {videos.slice(0, 2).map((vid) => (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => onOpenPlayer(vid)}
                    className={`w-full text-right p-3 rounded-xl border space-y-1 cursor-pointer ${
                      isDarkPage ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono truncate" dir="ltr">
                      {vid.sourceUrl}
                    </p>
                    <p className="text-xs font-bold">{vid.title}</p>
                    <p className={`text-[11px] line-clamp-2 ${isDarkPage ? 'text-slate-400' : 'text-slate-500'}`}>
                      {vid.description}
                    </p>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => quickNav('article', 'https://news.arabweb.example/geckoview')}
                  className={`w-full text-right p-3 rounded-xl border space-y-1 cursor-pointer ${
                    isDarkPage ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono truncate" dir="ltr">
                    https://news.arabweb.example/geckoview
                  </p>
                  <p className="text-xs font-bold">{ARTICLE_CONTENT.title}</p>
                  <p className={`text-[11px] line-clamp-2 ${isDarkPage ? 'text-slate-400' : 'text-slate-500'}`}>
                    {ARTICLE_CONTENT.paragraphs[0]}
                  </p>
                </button>
              </div>
            )}

            {/* Video Sniffer Floating Button on Video Pages */}
            {snifferOn && activeTab?.pageKind === 'videos' && !activeVideo && sheet === 'none' && (
              <button
                type="button"
                onClick={() => onRequestDownload(videos[0])}
                data-testid="video-sniffer-fab"
                className="sticky bottom-3 mr-3 inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-ember-600 hover:bg-ember-700 text-white text-xs font-semibold shadow-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>التقاط {videos.length} فيديو</span>
              </button>
            )}

            {/* Privacy Shield Bottom Sheet */}
            {sheet === 'shield' && (
              <div className="absolute inset-0 z-20 bg-black/50 flex items-end" onClick={() => setSheet('none')}>
                <div
                  className="w-full rounded-t-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-4 space-y-4"
                  onClick={(e) => e.stopPropagation()}
                  data-testid="privacy-shield-sheet"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-emerald-600" />
                      <h3 className="font-display text-sm font-bold">درع الخصوصية المحسّن</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSheet('none')}
                      aria-label="إغلاق لوحة الخصوصية"
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-center p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                    <div>
                      <p className="font-mono text-lg font-bold tabular-nums">{activeTab?.trackersBlockedOnTab ?? 0}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">متتبع في التبويب</p>
                    </div>
                    <div>
                      <p className="font-mono text-lg font-bold tabular-nums text-ember-600">
                        {ublockOn ? activeTab?.adsBlockedOnTab ?? 0 : 0}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">إعلان محجوب</p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between py-1">
                      <span>وضع HTTPS فقط</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={config.httpsOnly}
                        onClick={() => onUpdateConfig({ httpsOnly: !config.httpsOnly })}
                        className={`h-6 w-10 rounded-full relative transition-colors cursor-pointer ${
                          config.httpsOnly ? 'bg-ember-600' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                            config.httpsOnly ? 'right-1' : 'left-1'
                          }`}
                        />
                      </button>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span>حماية صارمة من التتبع</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={config.trackingProtection === 'strict'}
                        onClick={() =>
                          onUpdateConfig({
                            trackingProtection: config.trackingProtection === 'strict' ? 'standard' : 'strict',
                          })
                        }
                        className={`h-6 w-10 rounded-full relative transition-colors cursor-pointer ${
                          config.trackingProtection === 'strict' ? 'bg-ember-600' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                            config.trackingProtection === 'strict' ? 'right-1' : 'left-1'
                          }`}
                        />
                      </button>
                    </div>
                    <div className="flex items-center justify-between py-1 text-slate-500 dark:text-slate-400">
                      <span>إجمالي المحجوب</span>
                      <span className="font-mono tabular-nums">
                        {privacyStats.trackersBlocked + privacyStats.adsBlocked}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tabs Switcher Sheet */}
            {sheet === 'tabs' && (
              <div className="absolute inset-0 z-20 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
                <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setTabsFilter('normal')}
                      className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                        tabsFilter === 'normal'
                          ? 'bg-white dark:bg-slate-800 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      عادية ({tabs.filter((t) => !t.isPrivate).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTabsFilter('private')}
                      className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                        tabsFilter === 'private'
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-500'
                      }`}
                    >
                      خاصة ({tabs.filter((t) => t.isPrivate).length})
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSheet('none')}
                    aria-label="إغلاق التبويبات"
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2.5 content-start">
                  {filteredTabs.map((tab) => (
                    <div
                      key={tab.id}
                      className={`rounded-xl border p-2.5 flex flex-col justify-between min-h-[100px] ${
                        tab.id === activeTabId
                          ? tab.isPrivate
                            ? 'border-violet-500 bg-violet-500/10'
                            : 'border-ember-600 bg-ember-50 dark:bg-ember-600/10'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectTab(tab.id);
                            setSheet('none');
                          }}
                          className="text-right text-xs font-bold line-clamp-2 flex-1 cursor-pointer"
                        >
                          {tab.title}
                        </button>
                        {tabs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onCloseTab(tab.id)}
                            aria-label={`إغلاق تبويب ${tab.title}`}
                            className="p-0.5 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 truncate" dir="ltr">
                        {tab.url}
                      </span>
                    </div>
                  ))}
                  {filteredTabs.length === 0 && (
                    <p className="col-span-2 text-center text-xs text-slate-500 py-8">
                      لا توجد تبويبات في هذا القسم بعد.
                    </p>
                  )}
                </div>

                <div className="p-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      onNewTab(tabsFilter === 'private');
                      setSheet('none');
                    }}
                    className={`w-full py-2.5 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer ${
                      tabsFilter === 'private' ? 'bg-violet-600' : 'bg-ember-600'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>{tabsFilter === 'private' ? 'تبويب خاص جديد' : 'تبويب جديد'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Quick Extensions Sheet */}
            {sheet === 'extensions' && (
              <div className="absolute inset-0 z-20 bg-black/50 flex items-end" onClick={() => setSheet('none')}>
                <div
                  className="w-full rounded-t-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-4 space-y-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold">الإضافات المثبتة</h3>
                    <button
                      type="button"
                      onClick={() => {
                        setSheet('none');
                        onOpenExtensionsView();
                      }}
                      className="text-xs font-medium text-ember-600 cursor-pointer"
                    >
                      إدارة الكل
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {extensions.filter((e) => e.installed).map((ext) => (
                      <div key={ext.id} className="py-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium">{ext.name}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={ext.enabled}
                          onClick={() => onToggleExtension(ext.id)}
                          className={`h-6 w-10 rounded-full relative transition-colors cursor-pointer ${
                            ext.enabled ? 'bg-ember-600' : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                        >
                          <span
                            className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                              ext.enabled ? 'right-1' : 'left-1'
                            }`}
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Overflow Menu Sheet */}
            {sheet === 'menu' && (
              <div className="absolute inset-0 z-20 bg-black/50 flex items-end" onClick={() => setSheet('none')}>
                <div
                  className="w-full rounded-t-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-4 grid grid-cols-2 gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onNewTab(true);
                      setSheet('none');
                    }}
                    className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs font-medium cursor-pointer"
                  >
                    <EyeOff className="w-4 h-4 text-violet-600" />
                    <span>تبويب خاص</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSheet('none');
                      onOpenDownloadsView();
                    }}
                    className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs font-medium cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-ember-600" />
                    <span>التنزيلات ({activeDownloadsCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheet('extensions')}
                    className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs font-medium cursor-pointer"
                  >
                    <Puzzle className="w-4 h-4 text-sky-600" />
                    <span>الإضافات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheet('history')}
                    className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs font-medium cursor-pointer"
                  >
                    <History className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                    <span>السجل ({history.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      quickNav('home', 'about:home');
                    }}
                    className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs font-medium cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4 text-amber-600" />
                    <span>الرئيسية</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeTab?.pageKind === 'article') onToggleReaderMode();
                      else quickNav('article', 'https://news.arabweb.example/geckoview');
                      setSheet('none');
                    }}
                    className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs font-medium cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-emerald-600" />
                    <span>وضع القراءة</span>
                  </button>
                </div>
              </div>
            )}

            {/* History Sheet */}
            {sheet === 'history' && (
              <div className="absolute inset-0 z-20 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
                <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold">سجل التصفح</h3>
                  <button
                    type="button"
                    onClick={() => setSheet('none')}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 p-2">
                  {history.length === 0 ? (
                    <p className="text-center text-xs text-slate-500 py-8">السجل فارغ حالياً.</p>
                  ) : (
                    history.slice(0, 12).map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => quickNav(entry.pageKind, entry.url)}
                        className="w-full text-right p-2.5 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-lg cursor-pointer"
                      >
                        <p className="text-xs font-semibold truncate">{entry.title}</p>
                        <p className="text-[10px] font-mono text-slate-500 truncate" dir="ltr">
                          {entry.url}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* UC Browser-Style Custom Video Player Overlay */}
            {activeVideo && (
              <UCVideoPlayer
                video={activeVideo}
                gesturesEnabled={config.enableGestures}
                sponsorBlockEnabled={sponsorBlockOn}
                backgroundAudioEnabled={config.enableBackgroundAudio}
                onClose={onClosePlayer}
                onRequestDownload={onRequestDownload}
              />
            )}
          </div>

          {/* Firefox-Android-Style Bottom Address Toolbar */}
          <div
            className={`px-2.5 py-2 border-t shrink-0 space-y-2 ${
              activeTab?.isPrivate
                ? 'bg-[#1c1030] border-violet-900/70 text-violet-100'
                : isDarkPage
                  ? 'bg-slate-900 border-slate-800 text-slate-100'
                  : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <form onSubmit={handleSubmitUrl} className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSheet(sheet === 'shield' ? 'none' : 'shield')}
                aria-label="فتح درع الخصوصية"
                className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center shrink-0 cursor-pointer ${
                  activeTab?.isPrivate
                    ? 'text-violet-300 bg-violet-500/20'
                    : config.trackingProtection === 'strict'
                      ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                      : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Shield className="w-4 h-4" />
              </button>

              <div
                className={`flex-1 flex items-center gap-1.5 px-2.5 h-9 rounded-lg border text-xs ${
                  activeTab?.isPrivate
                    ? 'bg-[#2a1947] border-violet-700/60'
                    : isDarkPage
                      ? 'bg-slate-800 border-slate-700'
                      : 'bg-slate-100 border-slate-200'
                }`}
              >
                {config.httpsOnly && activeTab?.url.startsWith('https') ? (
                  <Lock className="w-3 h-3 text-emerald-500 shrink-0" />
                ) : (
                  <Search className="w-3 h-3 text-slate-400 shrink-0" />
                )}
                <input
                  type="text"
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  placeholder="ابحث أو اكتب رابطاً..."
                  aria-label="شريط عنوان المتصفح"
                  dir="ltr"
                  className="w-full bg-transparent outline-none text-[11px] font-mono placeholder:font-sans placeholder:text-right"
                />
                <button
                  type="button"
                  onClick={() => onNavigate(activeTab?.url || 'about:home')}
                  aria-label="إعادة تحميل الصفحة"
                  className="text-slate-400 hover:text-ember-600 shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSheet(sheet === 'extensions' ? 'none' : 'extensions')}
                aria-label="الإضافات السريعة"
                className="min-w-[34px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
              >
                <Puzzle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setSheet(sheet === 'tabs' ? 'none' : 'tabs')}
                aria-label={`التبويبات المفتوحة: ${tabs.length}`}
                className="min-w-[34px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
              >
                <span className="w-5 h-5 rounded-[5px] border-2 border-current text-[10px] font-mono font-bold tabular-nums flex items-center justify-center">
                  {tabs.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSheet(sheet === 'menu' ? 'none' : 'menu')}
                aria-label="القائمة الرئيسية للمتصفح"
                className="min-w-[32px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </form>

            {/* Android gesture navigation pill */}
            <div className="flex justify-center pt-0.5">
              <span className="w-24 h-1 rounded-full bg-current opacity-20" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
