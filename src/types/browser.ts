export type WorkspaceView = 'simulator' | 'extensions' | 'downloads' | 'code';

export type TrackingProtectionLevel = 'standard' | 'strict' | 'custom';
export type GeckoChannel = 'release' | 'beta' | 'nightly';
export type ThreadCount = 4 | 8 | 16;
export type VideoQuality = '360p' | '720p' | '1080p' | '4K' | 'mp3';
export type AspectMode = 'fit' | 'fill' | 'stretch';

export interface ProjectConfig {
  appName: string;
  packageName: string;
  geckoChannel: GeckoChannel;
  minSdk: number;
  defaultThreads: ThreadCount;
  trackingProtection: TrackingProtectionLevel;
  httpsOnly: boolean;
  blockTrackers: boolean;
  blockFingerprinters: boolean;
  blockCryptominers: boolean;
  blockSocialCookies: boolean;
  enableGestures: boolean;
  enableBackgroundAudio: boolean;
  autoSniffVideos: boolean;
}

export type PageKind = 'home' | 'videos' | 'article' | 'search';

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  pageKind: PageKind;
  isPrivate: boolean;
  readerMode: boolean;
  searchQuery?: string;
  activeVideoId?: string;
  trackersBlockedOnTab: number;
  adsBlockedOnTab: number;
}

export interface VideoAsset {
  id: string;
  title: string;
  channel: string;
  durationSec: number;
  viewsLabel: string;
  publishedLabel: string;
  category: string;
  thumbnail: string;
  sourceUrl: string;
  availableQualities: Array<{
    quality: VideoQuality;
    sizeMb: number;
    format: string;
  }>;
  sponsorSegment?: {
    startSec: number;
    endSec: number;
    label: string;
  };
  description: string;
}

export interface ExtensionItem {
  id: string;
  name: string;
  slug: string;
  author: string;
  version: string;
  category: 'privacy' | 'media' | 'appearance' | 'productivity';
  summary: string;
  permissions: string[];
  installed: boolean;
  enabled: boolean;
  rating: number;
  usersLabel: string;
  effectKey: 'ublock' | 'dark_reader' | 'video_sniffer' | 'sponsorblock' | 'privacy_badger' | 'translator';
}

export type DownloadStatus = 'downloading' | 'paused' | 'completed' | 'error';

export interface DownloadSegment {
  index: number;
  progress: number; // 0..100
  speedMbps: number;
}

export interface DownloadTask {
  id: string;
  videoId?: string;
  title: string;
  sourceUrl: string;
  thumbnail?: string;
  quality: VideoQuality;
  format: string;
  totalSizeMb: number;
  downloadedMb: number;
  threadCount: ThreadCount;
  status: DownloadStatus;
  speedMbps: number;
  etaSec: number;
  segments: DownloadSegment[];
  createdAt: number;
  completedAt?: number;
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  pageKind: PageKind;
  shortLabel: string;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  visitedAt: number;
  pageKind: PageKind;
}

export interface PrivacyStats {
  trackersBlocked: number;
  adsBlocked: number;
  cookiesBlocked: number;
  fingerprintersBlocked: number;
  cryptominersBlocked: number;
  dataSavedMb: number;
}

export interface GeneratedFile {
  path: string;
  language: string;
  category: 'github' | 'gradle' | 'kotlin' | 'xml' | 'extension' | 'docs';
  description: string;
  content: string;
}
