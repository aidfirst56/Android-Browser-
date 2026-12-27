import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Sun,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AspectMode, VideoAsset } from '../types/browser';
import { clampGestureValue, formatDuration } from '../utils/browserLogic';

interface UCVideoPlayerProps {
  video: VideoAsset;
  gesturesEnabled: boolean;
  sponsorBlockEnabled: boolean;
  backgroundAudioEnabled: boolean;
  onClose: () => void;
  onRequestDownload: (video: VideoAsset) => void;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const ASPECT_MODES: Array<{ id: AspectMode; label: string }> = [
  { id: 'fit', label: 'ملاءمة' },
  { id: 'fill', label: 'ملء' },
  { id: 'stretch', label: 'تمديد' },
];

export function UCVideoPlayer({
  video,
  gesturesEnabled,
  sponsorBlockEnabled,
  backgroundAudioEnabled,
  onClose,
  onRequestDownload,
}: UCVideoPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(12);
  const [speed, setSpeed] = useState(1);
  const [brightness, setBrightness] = useState(90);
  const [volume, setVolume] = useState(80);
  const [muted, setMuted] = useState(false);
  const [aspectMode, setAspectMode] = useState<AspectMode>('fit');
  const [locked, setLocked] = useState(false);
  const [nightDim, setNightDim] = useState(false);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [pipMode, setPipMode] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [skipNotice, setSkipNotice] = useState<string | null>(null);
  const [gestureHud, setGestureHud] = useState<{
    kind: 'brightness' | 'volume' | 'seek';
    label: string;
    value: number;
  } | null>(null);

  const dragStartRef = useRef<{
    x: number;
    y: number;
    mode: 'brightness' | 'volume' | 'seek' | null;
    startBrightness: number;
    startVolume: number;
    startTime: number;
    moved: boolean;
  } | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const timeRef = useRef(currentTime);
  const isPlayingRef = useRef(isPlaying);
  const speedRef = useRef(speed);
  const aspectRef = useRef(aspectMode);

  useEffect(() => {
    timeRef.current = currentTime;
  }, [currentTime]);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  useEffect(() => {
    aspectRef.current = aspectMode;
  }, [aspectMode]);

  // Preload thumbnail image for smooth animated canvas stream
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = video.thumbnail;
    img.onload = () => {
      imageRef.current = img;
    };
    setCurrentTime(0);
    setIsPlaying(true);
    setLoopA(null);
    setLoopB(null);
    setSkipNotice(null);
  }, [video.id, video.thumbnail]);

  // Playback timer + A-B loop + SponsorBlock auto-skip
  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      setCurrentTime((prev) => {
        let next = prev + 0.25 * speed;

        if (loopA !== null && loopB !== null && loopB > loopA && next >= loopB) {
          return loopA;
        }

        if (
          sponsorBlockEnabled &&
          video.sponsorSegment &&
          next >= video.sponsorSegment.startSec &&
          next < video.sponsorSegment.endSec
        ) {
          setSkipNotice(`تم تخطي ${video.sponsorSegment.label} تلقائياً`);
          window.setTimeout(() => setSkipNotice(null), 3200);
          return video.sponsorSegment.endSec;
        }

        if (next >= video.durationSec) {
          return 0;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [isPlaying, speed, loopA, loopB, sponsorBlockEnabled, video.durationSec, video.sponsorSegment]);

  // Animated canvas rendering loop simulating smooth HD playback
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#05070d';
      ctx.fillRect(0, 0, w, h);

      const img = imageRef.current;
      const t = timeRef.current + (isPlayingRef.current ? (now % 1000) * 0.0002 * speedRef.current : 0);

      if (img) {
        const imgRatio = img.width / img.height;
        const canvasRatio = w / h;
        const panX = Math.sin(t * 0.35) * 14;
        const zoom = 1.04 + Math.sin(t * 0.22) * 0.035;

        let drawW = w;
        let drawH = h;
        let dx = 0;
        let dy = 0;

        if (aspectRef.current === 'fit') {
          if (imgRatio > canvasRatio) {
            drawW = w * zoom;
            drawH = (w / imgRatio) * zoom;
          } else {
            drawH = h * zoom;
            drawW = h * imgRatio * zoom;
          }
          dx = (w - drawW) / 2 + panX;
          dy = (h - drawH) / 2;
        } else if (aspectRef.current === 'fill') {
          if (imgRatio > canvasRatio) {
            drawH = h * zoom;
            drawW = h * imgRatio * zoom;
          } else {
            drawW = w * zoom;
            drawH = (w / imgRatio) * zoom;
          }
          dx = (w - drawW) / 2 + panX;
          dy = (h - drawH) / 2;
        } else {
          drawW = w * zoom;
          drawH = h * zoom;
          dx = (w - drawW) / 2;
          dy = (h - drawH) / 2;
        }

        ctx.drawImage(img, dx, dy, drawW, drawH);

        // Soft moving light gradient reflecting active playback
        const glowX = ((t * 48) % (w + 180)) - 90;
        const grad = ctx.createRadialGradient(glowX, h * 0.35, 10, glowX, h * 0.35, w * 0.45);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const showTempHud = (kind: 'brightness' | 'volume' | 'seek', label: string, value: number) => {
    setGestureHud({ kind, label, value });
    if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => setGestureHud(null), 900);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (locked || pipMode) return;
    const rect = surfaceRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = e.clientX - rect.left;
    const side: 'brightness' | 'volume' = relX < rect.width / 2 ? 'brightness' : 'volume';
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      mode: side,
      startBrightness: brightness,
      startVolume: volume,
      startTime: currentTime,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStartRef.current;
    if (!state || !gesturesEnabled || locked || pipMode) return;
    const dx = e.clientX - state.x;
    const dy = e.clientY - state.y;
    if (!state.moved && Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    state.moved = true;

    if (Math.abs(dx) > Math.abs(dy)) {
      const seekDelta = Math.round(dx * 0.25);
      const nextTime = Math.max(0, Math.min(video.durationSec, state.startTime + seekDelta));
      setCurrentTime(nextTime);
      const sign = seekDelta >= 0 ? '+' : '';
      showTempHud('seek', `${sign}${seekDelta} ث · ${formatDuration(nextTime)}`, (nextTime / video.durationSec) * 100);
    } else if (state.mode === 'brightness') {
      const delta = Math.round(-dy * 0.45);
      const next = clampGestureValue(state.startBrightness, delta, 20, 100);
      setBrightness(next);
      showTempHud('brightness', `السطوع ${next}%`, next);
    } else {
      const delta = Math.round(-dy * 0.45);
      const next = clampGestureValue(state.startVolume, delta, 0, 100);
      setVolume(next);
      setMuted(next === 0);
      showTempHud('volume', `الصوت ${next}%`, next);
    }
  };

  const handlePointerUp = () => {
    const state = dragStartRef.current;
    dragStartRef.current = null;
    if (!state || !state.moved) {
      setShowControls((prev) => !prev);
    }
  };

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(speed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setSpeed(next);
  };

  const cycleAspect = () => {
    const idx = ASPECT_MODES.findIndex((m) => m.id === aspectMode);
    setAspectMode(ASPECT_MODES[(idx + 1) % ASPECT_MODES.length].id);
  };

  const toggleABLoop = () => {
    if (loopA === null) {
      setLoopA(Math.floor(currentTime));
    } else if (loopB === null) {
      const candidateB = Math.floor(currentTime);
      setLoopB(candidateB > loopA ? candidateB : Math.min(video.durationSec, loopA + 15));
    } else {
      setLoopA(null);
      setLoopB(null);
    }
  };

  const brightnessOpacity = Math.max(0.25, brightness / 100);
  const progressPct = video.durationSec > 0 ? (currentTime / video.durationSec) * 100 : 0;
  const activeAspectLabel = ASPECT_MODES.find((m) => m.id === aspectMode)?.label ?? 'ملاءمة';

  if (pipMode) {
    return (
      <div
        className="absolute bottom-20 left-3 z-30 w-44 rounded-xl overflow-hidden shadow-2xl border border-white/20 bg-slate-950"
        data-testid="uc-player-pip"
      >
        <div className="relative aspect-video">
          <canvas ref={canvasRef} width={320} height={180} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
              className="w-8 h-8 rounded-full bg-white/20 backdrop-blur flex items-center justify-center text-white cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setPipMode(false)}
              aria-label="توسيع المشغل"
              className="w-8 h-8 rounded-full bg-white/20 backdrop-blur flex items-center justify-center text-white cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المشغل المصغر"
              className="w-8 h-8 rounded-full bg-white/20 backdrop-blur flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
            <div className="h-full bg-ember-500" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="absolute inset-0 z-30 bg-black flex flex-col text-white select-none"
      data-testid="uc-video-player"
      data-playing={isPlaying ? 'true' : 'false'}
      data-speed={speed}
      data-locked={locked ? 'true' : 'false'}
    >
      {/* Top Bar */}
      {(showControls || locked) && (
        <div className="relative z-20 flex items-center justify-between gap-2 px-3 py-2.5 bg-gradient-to-b from-black/85 to-transparent">
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق مشغل الفيديو"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <p className="flex-1 text-xs font-medium truncate text-center">
            {video.title}
          </p>
          <button
            type="button"
            onClick={() => onRequestDownload(video)}
            aria-label="تحميل الفيديو بسرعة عالية"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-ember-600 hover:bg-ember-700 text-xs font-semibold cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تحميل</span>
          </button>
        </div>
      )}

      {/* Video canvas + gesture surface */}
      <div
        ref={surfaceRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="relative flex-1 overflow-hidden touch-none flex items-center justify-center"
      >
        <canvas
          ref={canvasRef}
          width={480}
          height={270}
          className="w-full h-full object-cover"
          style={{
            filter: `brightness(${brightnessOpacity}) ${nightDim ? 'sepia(0.28) brightness(0.75)' : ''}`,
          }}
        />

        {/* SponsorBlock skip toast */}
        {skipNotice && (
          <div className="absolute top-3 inset-x-0 flex justify-center pointer-events-none px-4">
            <span className="px-3 py-1.5 rounded-lg bg-slate-900/90 border border-white/15 text-xs text-white">
              {skipNotice}
            </span>
          </div>
        )}

        {/* Gesture HUD feedback */}
        {gestureHud && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="px-4 py-3 rounded-xl bg-black/80 border border-white/15 backdrop-blur flex flex-col items-center gap-2 min-w-[140px]">
              <div className="flex items-center gap-1.5 text-xs font-semibold font-mono tabular-nums">
                {gestureHud.kind === 'brightness' && <Sun className="w-4 h-4 text-amber-400" />}
                {gestureHud.kind === 'volume' && <Volume2 className="w-4 h-4 text-sky-400" />}
                <span>{gestureHud.label}</span>
              </div>
              <div className="w-28 h-1.5 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full bg-ember-500"
                  style={{ width: `${Math.min(100, Math.max(0, gestureHud.value))}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Screen Lock Floating Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setLocked((l) => !l);
          }}
          aria-label={locked ? 'إلغاء قفل الشاشة' : 'قفل شاشة المشغل'}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/60 border border-white/20 flex items-center justify-center hover:bg-black/80 cursor-pointer"
        >
          {locked ? <Lock className="w-4 h-4 text-ember-500" /> : <Unlock className="w-4 h-4" />}
        </button>

        {/* Subtle gesture hint strip aligned to actual physical sides */}
        {showControls && !locked && gesturesEnabled && (
          <div
            dir="ltr"
            className="absolute top-2 inset-x-2.5 flex items-center justify-between text-[10px] text-white pointer-events-none gap-2"
          >
            <span className="bg-black/50 backdrop-blur-sm px-2 py-0.5 rounded">
              اسحب يساراً للسطوع ({brightness}%)
            </span>
            <span className="bg-black/50 backdrop-blur-sm px-2 py-0.5 rounded">
              اسحب يميناً للصوت ({muted ? 0 : volume}%)
            </span>
          </div>
        )}
      </div>

      {/* Bottom UC-style Controls */}
      {showControls && !locked && (
        <div className="relative z-20 px-3 pt-2 pb-3 bg-gradient-to-t from-black/95 via-black/85 to-transparent space-y-2.5">
          {/* Timeline with SponsorBlock & A-B Loop markers */}
          <div className="space-y-1" dir="ltr">
            <div className="relative flex items-center">
              <input
                type="range"
                min={0}
                max={video.durationSec}
                step={1}
                value={Math.floor(currentTime)}
                onChange={(e) => setCurrentTime(Number(e.target.value))}
                aria-label="شريط تقدم الفيديو"
                className="w-full h-1.5 accent-ember-600 cursor-pointer bg-white/25 rounded-lg"
              />
              {sponsorBlockEnabled && video.sponsorSegment && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-1.5 bg-amber-400/90 rounded"
                  style={{
                    left: `${(video.sponsorSegment.startSec / video.durationSec) * 100}%`,
                    width: `${((video.sponsorSegment.endSec - video.sponsorSegment.startSec) / video.durationSec) * 100}%`,
                  }}
                />
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-white/80">
              <span>{formatDuration(currentTime)}</span>
              {loopA !== null && (
                <span className="text-ember-400" dir="rtl">
                  تكرار: {formatDuration(loopA)} - {loopB !== null ? formatDuration(loopB) : '...'}
                </span>
              )}
              <span>{formatDuration(video.durationSec)}</span>
            </div>
          </div>

          {/* Primary transport row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentTime((t) => Math.max(0, t - 10))}
                aria-label="رجوع 10 ثوانٍ"
                className="w-9 h-9 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل الفيديو'}
                className="w-10 h-10 rounded-full bg-ember-600 hover:bg-ember-700 flex items-center justify-center cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4.5 h-4.5" /> : <Play className="w-4.5 h-4.5" />}
              </button>
              <button
                type="button"
                onClick={() => setCurrentTime((t) => Math.min(video.durationSec, t + 10))}
                aria-label="تقديم 10 ثوانٍ"
                className="w-9 h-9 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setNightDim((n) => !n)}
                aria-label="وضع الإضاءة الليلية للمشغل"
                className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${
                  nightDim ? 'bg-amber-500/30 text-amber-300' : 'hover:bg-white/15'
                }`}
              >
                <Moon className="w-4 h-4" />
              </button>
              {backgroundAudioEnabled && (
                <button
                  type="button"
                  onClick={() => setPipMode(true)}
                  aria-label="تصغير إلى صورة داخل صورة"
                  className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Secondary UC feature strip */}
          <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-white/10 text-[11px]">
            <button
              type="button"
              onClick={cycleSpeed}
              className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 font-mono tabular-nums cursor-pointer"
            >
              {speed}x
            </button>
            <button
              type="button"
              onClick={cycleAspect}
              className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              الأبعاد: {activeAspectLabel}
            </button>
            <button
              type="button"
              onClick={toggleABLoop}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md cursor-pointer ${
                loopA !== null ? 'bg-ember-600/80 text-white' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              <Repeat className="w-3 h-3" />
              <span>{loopA === null ? 'تكرار A-B' : loopB === null ? 'حدد B' : 'إلغاء'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
