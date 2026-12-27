import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceDownloadTask,
  clampGestureValue,
  computeBlockDelta,
  createDownloadTask,
  formatDuration,
  formatSizeMb,
  getOverallDownloadProgress,
  normalizeBrowserInput,
  sanitizePackageName,
} from './browserLogic';
import { generateAndroidProjectFiles } from './androidCodeGenerator';
import { DEFAULT_PROJECT_CONFIG, INITIAL_EXTENSIONS } from '../data/seedData';

test('normalizeBrowserInput upgrades http URLs and detects search queries', () => {
  const httpNav = normalizeBrowserInput('http://example.com/news');
  assert.equal(httpNav.url, 'https://example.com/news');
  assert.equal(httpNav.pageKind, 'article');

  const searchNav = normalizeBrowserInput('أفضل إضافات فايرفوكس');
  assert.equal(searchNav.pageKind, 'search');
  assert.equal(searchNav.searchQuery, 'أفضل إضافات فايرفوكس');

  const videoNav = normalizeBrowserInput('فيديو');
  assert.equal(videoNav.pageKind, 'videos');
});

test('multi-thread download splits segments and advances to completion', () => {
  let task = createDownloadTask({
    id: 'dl-test-1',
    title: 'ملف اختبار',
    sourceUrl: 'https://media.example.org/test.mp4',
    quality: '720p',
    format: 'MP4',
    totalSizeMb: 40,
    threadCount: 8,
    now: 1000,
  });

  assert.equal(task.segments.length, 8);
  assert.equal(getOverallDownloadProgress(task), 0);

  task = advanceDownloadTask(task, 1, 1);
  assert.ok(task.downloadedMb > 0);
  assert.ok(task.speedMbps > 0);

  for (let i = 0; i < 40; i++) {
    task = advanceDownloadTask(task, 1, i + 2);
  }
  assert.equal(task.status, 'completed');
  assert.equal(task.downloadedMb, 40);
  assert.equal(getOverallDownloadProgress(task), 100);
});

test('privacy block delta respects uBlock and strict tracking protection', () => {
  const strictDelta = computeBlockDelta('videos', DEFAULT_PROJECT_CONFIG, INITIAL_EXTENSIONS);
  assert.ok(strictDelta.ads > 0);
  assert.ok(strictDelta.trackers > 0);

  const disabledExtensions = INITIAL_EXTENSIONS.map((e) => ({ ...e, enabled: false }));
  const standardConfig = { ...DEFAULT_PROJECT_CONFIG, trackingProtection: 'standard' as const };
  const lowerDelta = computeBlockDelta('videos', standardConfig, disabledExtensions);
  assert.equal(lowerDelta.ads, 0);
  assert.ok(lowerDelta.trackers < strictDelta.trackers);
});

test('formatters and gesture clamp handle boundary values', () => {
  assert.equal(formatDuration(125), '02:05');
  assert.equal(formatSizeMb(1536), '1.50 GB');
  assert.equal(clampGestureValue(95, 20), 100);
  assert.equal(clampGestureValue(5, -30), 0);
  assert.equal(sanitizePackageName('Com.My App/Test!'), 'com.myappTest'.toLowerCase());
});

test('android code generator injects user configuration accurately', () => {
  const customConfig = {
    ...DEFAULT_PROJECT_CONFIG,
    appName: 'متصفح النسر',
    packageName: 'org.eagle.browser',
    defaultThreads: 16 as const,
    geckoChannel: 'nightly' as const,
  };
  const files = generateAndroidProjectFiles(customConfig, INITIAL_EXTENSIONS);
  const gradle = files.find((f) => f.path === 'app/build.gradle.kts');
  const rootGradle = files.find((f) => f.path === 'build.gradle.kts');
  const ghWorkflow = files.find((f) => f.path === '.github/workflows/build-apk.yml');
  const mainActivity = files.find((f) => f.path.includes('org/eagle/browser/MainBrowserActivity.kt'));
  const service = files.find((f) => f.path.includes('org/eagle/browser/downloader/MultiThreadDownloadService.kt'));
  assert.ok(gradle);
  assert.ok(rootGradle);
  assert.ok(ghWorkflow);
  assert.ok(ghWorkflow.content.includes('assembleDebug'));
  assert.ok(ghWorkflow.content.includes('app-debug.apk'));
  assert.ok(gradle.content.includes('geckoview-nightly'));
  assert.ok(gradle.content.includes('16'));
  assert.ok(mainActivity);
  assert.ok(mainActivity.content.includes('package org.eagle.browser'));
  assert.ok(mainActivity.content.includes('privacyShield.applyTo(settingsBuilder)'));
  assert.ok(service);
});
