import {
  DownloadSegment,
  DownloadTask,
  ExtensionItem,
  PageKind,
  PrivacyStats,
  ProjectConfig,
  ThreadCount,
  VideoQuality,
} from '../types/browser';

export interface ParsedNavigation {
  url: string;
  title: string;
  pageKind: PageKind;
  searchQuery?: string;
}

export function normalizeBrowserInput(rawInput: string): ParsedNavigation {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed === 'about:home' || trimmed === 'home') {
    return {
      url: 'about:home',
      title: 'الصفحة الرئيسية',
      pageKind: 'home',
    };
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    const upgraded = trimmed.startsWith('http://') ? `https://${trimmed.slice(7)}` : trimmed;
    if (lower.includes('video') || lower.includes('media.example')) {
      return {
        url: upgraded,
        title: 'بوابة الفيديو — متصفح سريع',
        pageKind: 'videos',
      };
    }
    if (lower.includes('gecko')) {
      return {
        url: upgraded,
        title: 'معمارية GeckoView وتطوير الإضافات',
        pageKind: 'article',
      };
    }
    let host = upgraded;
    try {
      host = new URL(upgraded).hostname;
    } catch {
      host = upgraded;
    }
    return {
      url: upgraded,
      title: host,
      pageKind: 'article',
    };
  }

  if (lower.includes('video') || lower.includes('فيديو')) {
    return {
      url: 'https://videos.arabweb.example',
      title: 'بوابة الفيديو — متصفح سريع',
      pageKind: 'videos',
    };
  }

  if (lower.includes('news') || lower.includes('gecko') || lower.includes('مقال') || lower.includes('أخبار')) {
    return {
      url: 'https://news.arabweb.example/geckoview',
      title: 'معمارية GeckoView وتطوير الإضافات',
      pageKind: 'article',
    };
  }

  return {
    url: `https://search.arabweb.example?q=${encodeURIComponent(trimmed)}`,
    title: `نتائج البحث: ${trimmed}`,
    pageKind: 'search',
    searchQuery: trimmed,
  };
}

export function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatSizeMb(sizeMb: number): string {
  if (!Number.isFinite(sizeMb) || sizeMb < 0) return '0.0 MB';
  if (sizeMb >= 1024) {
    return `${(sizeMb / 1024).toFixed(2)} GB`;
  }
  return `${sizeMb.toFixed(1)} MB`;
}

export function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const rounded = Math.ceil(seconds);
  if (rounded < 60) return `${rounded} ث`;
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins} د ${secs} ث`;
}

export function createDownloadTask(params: {
  id: string;
  videoId?: string;
  title: string;
  sourceUrl: string;
  thumbnail?: string;
  quality: VideoQuality;
  format: string;
  totalSizeMb: number;
  threadCount: ThreadCount;
  now?: number;
}): DownloadTask {
  const segments: DownloadSegment[] = Array.from({ length: params.threadCount }, (_, index) => ({
    index,
    progress: 0,
    speedMbps: 0,
  }));

  return {
    id: params.id,
    videoId: params.videoId,
    title: params.title,
    sourceUrl: params.sourceUrl,
    thumbnail: params.thumbnail,
    quality: params.quality,
    format: params.format,
    totalSizeMb: Math.max(1, params.totalSizeMb),
    downloadedMb: 0,
    threadCount: params.threadCount,
    status: 'downloading',
    speedMbps: 0,
    etaSec: 0,
    segments,
    createdAt: params.now ?? Date.now(),
  };
}

/**
 * Pure deterministic tick helper for parallel multi-thread download simulation.
 * Each thread progresses independently based on thread count bandwidth scaling.
 */
export function advanceDownloadTask(
  task: DownloadTask,
  dtSec: number,
  seedFactor = 1,
): DownloadTask {
  if (task.status !== 'downloading' || dtSec <= 0) {
    return task;
  }

  const perSegmentTotalMb = task.totalSizeMb / task.threadCount;
  const threadMultiplier = task.threadCount === 16 ? 1.65 : task.threadCount === 8 ? 1.3 : 1;
  const baseThreadMBps = (1.45 * threadMultiplier) / Math.max(1, task.threadCount * 0.25);

  let totalSpeedMbps = 0;
  let totalDownloadedMb = 0;

  const updatedSegments = task.segments.map((seg) => {
    if (seg.progress >= 100) {
      totalDownloadedMb += perSegmentTotalMb;
      return { ...seg, progress: 100, speedMbps: 0 };
    }

    const wave = 0.72 + ((Math.sin(seedFactor * 2.1 + seg.index * 1.37) + 1) / 2) * 0.56;
    const threadMBps = baseThreadMBps * wave;
    const deltaPct = ((threadMBps * dtSec) / perSegmentTotalMb) * 100;
    const nextProgress = Math.min(100, seg.progress + deltaPct);

    totalDownloadedMb += (perSegmentTotalMb * nextProgress) / 100;
    const segMbps = nextProgress < 100 ? threadMBps * 8 : 0;
    totalSpeedMbps += segMbps;

    return {
      ...seg,
      progress: nextProgress,
      speedMbps: Number(segMbps.toFixed(1)),
    };
  });

  const clampedDownloaded = Math.min(task.totalSizeMb, totalDownloadedMb);
  const completed = updatedSegments.every((seg) => seg.progress >= 100) || clampedDownloaded >= task.totalSizeMb;
  const remainingMb = Math.max(0, task.totalSizeMb - clampedDownloaded);
  const totalMBps = totalSpeedMbps / 8;
  const etaSec = completed || totalMBps <= 0 ? 0 : remainingMb / totalMBps;

  return {
    ...task,
    segments: updatedSegments,
    downloadedMb: completed ? task.totalSizeMb : Number(clampedDownloaded.toFixed(2)),
    speedMbps: completed ? 0 : Number(totalSpeedMbps.toFixed(1)),
    etaSec: completed ? 0 : Math.ceil(etaSec),
    status: completed ? 'completed' : 'downloading',
    completedAt: completed ? Date.now() : undefined,
  };
}

export function getOverallDownloadProgress(task: DownloadTask): number {
  if (task.totalSizeMb <= 0) return 0;
  return Math.min(100, Math.round((task.downloadedMb / task.totalSizeMb) * 100));
}

export function computeBlockDelta(
  pageKind: PageKind,
  config: ProjectConfig,
  extensions: ExtensionItem[],
): {
  trackers: number;
  ads: number;
  cookies: number;
  fingerprinters: number;
  cryptominers: number;
  dataSavedMb: number;
} {
  if (pageKind === 'home') {
    return { trackers: 0, ads: 0, cookies: 0, fingerprinters: 0, cryptominers: 0, dataSavedMb: 0 };
  }

  const hasUblock = extensions.some((e) => e.effectKey === 'ublock' && e.installed && e.enabled);
  const hasBadger = extensions.some((e) => e.effectKey === 'privacy_badger' && e.installed && e.enabled);
  const strictBoost = config.trackingProtection === 'strict' ? 1.5 : 1;

  const baseTrackers = pageKind === 'videos' ? 8 : pageKind === 'article' ? 6 : 4;
  const trackers = config.blockTrackers
    ? Math.round(baseTrackers * strictBoost + (hasBadger ? 3 : 0))
    : 0;
  const ads = hasUblock ? (pageKind === 'videos' ? 5 : 3) : 0;
  const cookies = config.blockSocialCookies ? Math.round((pageKind === 'videos' ? 4 : 3) * strictBoost) : 0;
  const fingerprinters = config.blockFingerprinters ? (pageKind === 'videos' ? 2 : 1) : 0;
  const cryptominers = config.blockCryptominers && pageKind === 'videos' ? 1 : 0;

  const dataSavedMb = Number((ads * 0.42 + trackers * 0.08 + cookies * 0.04).toFixed(2));
  return { trackers, ads, cookies, fingerprinters, cryptominers, dataSavedMb };
}

export function mergePrivacyStats(
  current: PrivacyStats,
  delta: ReturnType<typeof computeBlockDelta>,
): PrivacyStats {
  return {
    trackersBlocked: current.trackersBlocked + delta.trackers,
    adsBlocked: current.adsBlocked + delta.ads,
    cookiesBlocked: current.cookiesBlocked + delta.cookies,
    fingerprintersBlocked: current.fingerprintersBlocked + delta.fingerprinters,
    cryptominersBlocked: current.cryptominersBlocked + delta.cryptominers,
    dataSavedMb: Number((current.dataSavedMb + delta.dataSavedMb).toFixed(2)),
  };
}

export function clampGestureValue(current: number, delta: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(current + delta)));
}

export function isExtensionActive(extensions: ExtensionItem[], key: ExtensionItem['effectKey']): boolean {
  return extensions.some((ext) => ext.effectKey === key && ext.installed && ext.enabled);
}

export function sanitizePackageName(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, '')
    .replace(/\.+/g, '.')
    .replace(/^\.|\.$/g, '');
  return cleaned || 'com.arabdev.foxstream';
}
