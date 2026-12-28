import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  FileDown,
  Flame,
  Globe,
  Pause,
  Play,
  ShieldCheck,
} from 'lucide-react';
import {
  HistoricalReplayId,
  RippleEvent,
  ZeroCopyTelemetryBus,
} from '../../runtime/zeroCopyBus.ts';
import { fetchDefiLlamaExploits } from '../../runtime/liveFeeds.ts';

interface RippleFieldCapsuleProps {
  bus: ZeroCopyTelemetryBus;
  slotView: 'A' | 'B';
  paused: boolean;
  inkHex: string;
  onExportEvidence: () => void;
  onRunReplay?: (scenario: HistoricalReplayId) => void;
}

function formatUsdCompact(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n}`;
}

export const RippleFieldCapsule: React.FC<RippleFieldCapsuleProps> = ({
  bus,
  slotView,
  paused,
  inkHex,
  onExportEvidence,
  onRunReplay,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [replayMode, setReplayMode] = useState<'LIVE' | 'REPLAY'>('LIVE');
  const [replayOffsetMs, setReplayOffsetMs] = useState<number>(0);
  const [isReplayPlaying, setIsReplayPlaying] = useState<boolean>(false);
  const [selectedRipple, setSelectedRipple] = useState<RippleEvent | null>(null);
  const [osintStatus, setOsintStatus] = useState<string | null>(null);
  const [loadingOsint, setLoadingOsint] = useState<boolean>(false);
  const [, forceTick] = useState(0);

  const replayOffsetRef = useRef(replayOffsetMs);
  const replayModeRef = useRef(replayMode);
  const selectedIdRef = useRef<string | null>(null);

  useEffect(() => {
    replayOffsetRef.current = replayOffsetMs;
    replayModeRef.current = replayMode;
    selectedIdRef.current = selectedRipple?.id ?? null;
  }, [replayOffsetMs, replayMode, selectedRipple]);

  // Smooth playback in Replay mode
  useEffect(() => {
    if (paused || replayMode !== 'REPLAY' || !isReplayPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      setReplayOffsetMs((prev) => {
        const next = prev - dt;
        if (next <= 0) {
          setIsReplayPlaying(false);
          return 0;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, replayMode, isReplayPlaying]);

  useEffect(() => {
    if (paused) return; // True noLoop() suspension
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    let rafId = 0;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Stark monochrome black surface for high-contrast spatial ripple inspection
      context.fillStyle = '#040507';
      context.fillRect(0, 0, w, h);

      // Subtle architectural crosshairs
      context.strokeStyle = 'rgba(255,255,255,0.055)';
      context.lineWidth = 1;
      const step = 32;
      context.beginPath();
      for (let x = step; x < w; x += step) {
        context.moveTo(x + 0.5, 0);
        context.lineTo(x + 0.5, h);
      }
      for (let y = step; y < h; y += step) {
        context.moveTo(0, y + 0.5);
        context.lineTo(w, y + 0.5);
      }
      context.stroke();

      const now =
        replayModeRef.current === 'LIVE'
          ? Date.now()
          : Date.now() - replayOffsetRef.current;

      const ripples = bus.getRipples();
      const visiblePoints: Array<{ x: number; y: number; alpha: number; event: RippleEvent }> = [];

      for (let i = 0; i < ripples.length; i++) {
        const rp = ripples[i];
        const age = now - rp.timestamp;
        if (age < 0 || age > 22000) continue;
        const alpha = Math.max(0.08, 1 - age / 22000);
        visiblePoints.push({
          x: rp.x * w,
          y: rp.y * h,
          alpha,
          event: rp,
        });
      }

      // Causal trajectory vectors linking recent footprints
      if (visiblePoints.length > 1) {
        context.save();
        context.setLineDash([3, 4]);
        for (let i = 1; i < visiblePoints.length; i++) {
          const prev = visiblePoints[i - 1];
          const curr = visiblePoints[i];
          const linkAlpha = Math.min(prev.alpha, curr.alpha) * 0.24;
          context.strokeStyle = `rgba(255,255,255,${linkAlpha.toFixed(3)})`;
          context.lineWidth = 1;
          context.beginPath();
          context.moveTo(prev.x, prev.y);
          context.lineTo(curr.x, curr.y);
          context.stroke();
        }
        context.restore();
      }

      // Draw footprints + expanding concentric waves
      for (let i = 0; i < visiblePoints.length; i++) {
        const { x, y, event } = visiblePoints[i];
        const age = now - event.timestamp;
        const life = age / 5400;
        const isSelected = selectedIdRef.current === event.id;
        const isAlert =
          event.kind === 'ESTOP' ||
          event.kind === 'CLAMP_BLOCK' ||
          event.kind === 'OSINT_EXPLOIT' ||
          event.kind === 'DRILL_THREAT';

        const baseRgb = isAlert ? '244,63,94' : '255,255,255';

        // Persistent footprint marker
        const fpAlpha = Math.max(0.14, 0.85 * (1 - age / 22000));
        context.fillStyle = event.bookmarked
          ? '#fbbf24'
          : `rgba(${baseRgb},${fpAlpha.toFixed(3)})`;
        context.beginPath();
        context.arc(x, y, isSelected ? 5 : isAlert ? 4 : 2.8, 0, Math.PI * 2);
        context.fill();

        if (isSelected) {
          context.strokeStyle = '#ffffff';
          context.lineWidth = 1.4;
          context.beginPath();
          context.arc(x, y, 10, 0, Math.PI * 2);
          context.stroke();
        }

        // Expanding monochrome wavefronts
        if (life >= 0 && life <= 1.75) {
          const ringCount = slotView === 'B' ? 2 : 3;
          for (let rIdx = 0; rIdx < ringCount; rIdx++) {
            const shifted = life - rIdx * 0.22;
            if (shifted <= 0 || shifted > 1.25) continue;
            const scaleBoost = event.amountUsd >= 1_000_000 ? 0.52 : 0.4;
            const radius = 7 + shifted * Math.min(w, h) * scaleBoost;
            const waveAlpha = Math.max(
              0,
              (1 - shifted / 1.25) * (rIdx === 0 ? 0.85 : 0.42)
            );
            context.strokeStyle = `rgba(${baseRgb},${waveAlpha.toFixed(3)})`;
            context.lineWidth = rIdx === 0 ? 1.6 : 1;
            context.beginPath();
            context.arc(x, y, radius, 0, Math.PI * 2);
            context.stroke();
          }
        }

        // Slot A crisp value/verdict tag near active footprints
        if (slotView === 'A' && (age < 7500 || isSelected || event.bookmarked)) {
          const labelAlpha = isSelected || event.bookmarked ? 0.95 : Math.max(0, 1 - age / 7500);
          context.font = '500 9.5px "JetBrains Mono", monospace';
          context.fillStyle = event.bookmarked
            ? `rgba(251,191,36,${labelAlpha.toFixed(3)})`
            : `rgba(${baseRgb},${(labelAlpha * 0.88).toFixed(3)})`;
          const tag =
            event.kind === 'ESTOP'
              ? 'ESTOP HALT'
              : event.kind === 'OSINT_EXPLOIT'
                ? `${formatUsdCompact(event.amountUsd)} → $0 CLAMP`
                : event.kind === 'CLAMP_BLOCK' || event.kind === 'DRILL_THREAT'
                  ? `BLOCKED ${formatUsdCompact(event.amountUsd)}`
                  : event.amountUsd > 0
                    ? formatUsdCompact(event.amountUsd)
                    : 'PROBE';
          context.fillText(tag, Math.min(w - 108, x + 8), Math.max(12, y - 6));
        }
      }

      if (replayModeRef.current === 'REPLAY') {
        context.strokeStyle = inkHex;
        context.lineWidth = 1.5;
        context.strokeRect(1, 1, w - 2, h - 2);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [bus, slotView, paused, inkHex]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const normX = Math.max(0.05, Math.min(0.95, clickX / rect.width));
    const normY = Math.max(0.08, Math.min(0.92, clickY / rect.height));

    // 1. Hit-test existing visible ripple footprints (22px radius) for forensic inspection
    const now = replayMode === 'LIVE' ? Date.now() : Date.now() - replayOffsetMs;
    const ripples = bus.getRipples();
    let closest: RippleEvent | null = null;
    let closestDist = 22;

    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      const age = now - rp.timestamp;
      if (age < 0 || age > 22000) continue;
      const dist = Math.hypot(rp.x * rect.width - clickX, rp.y * rect.height - clickY);
      if (dist <= closestDist) {
        closestDist = dist;
        closest = rp;
      }
    }

    if (closest) {
      setSelectedRipple(closest);
      return;
    }

    // 2. Otherwise drop a new live spatial footprint wave
    if (replayMode === 'REPLAY') {
      setReplayMode('LIVE');
      setReplayOffsetMs(0);
      setIsReplayPlaying(false);
    }

    const emitted = bus.emitRipple({
      x: normX,
      y: normY,
      kind: 'TOUCH_PROBE',
      amountUsd: 0,
      counterparty: 'Operator Direct Surface Probe',
      label: `Spatial Footprint Probe (${Math.round(normX * 100)}, ${Math.round(normY * 100)})`,
      confidence: 0.995,
      provenance: 'Direct Touch · Canvas Coordinate',
      law0Verdict: 'PROBE',
    });
    setSelectedRipple(emitted);
  };

  const triggerReplay = (scenario: HistoricalReplayId) => {
    setReplayMode('LIVE');
    setReplayOffsetMs(0);
    setIsReplayPlaying(false);
    bus.runHistoricalReplay(scenario);
    onRunReplay?.(scenario);
  };

  const handleFetchDefiLlama = async () => {
    setLoadingOsint(true);
    const { incidents, liveSource } = await fetchDefiLlamaExploits(6);
    setReplayMode('LIVE');
    setReplayOffsetMs(0);
    bus.injectLiveExploits(incidents);
    setOsintStatus(
      liveSource
        ? `Live DefiLlama: ${incidents.length} exploits streamed`
        : `Empirical Archive: ${incidents.length} exploits replayed`
    );
    setLoadingOsint(false);
  };

  const allRipples = bus.getRipples();
  const bookmarkedCount = allRipples.filter((r) => r.bookmarked).length;

  return (
    <div className="flex flex-col h-full gap-1.5">
      {/* 1-Click Historical Attack Replays + Live DefiLlama OSINT Trigger */}
      {slotView === 'A' && (
        <div
          className="flex items-center gap-1 overflow-x-auto pb-0.5 text-[10px] font-mono"
          data-interactive="true"
        >
          <button
            type="button"
            onClick={() => triggerReplay('BINANCE_6_3B')}
            className="px-2 py-1 rounded border border-white/12 bg-white/5 hover:bg-white/12 text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Replay $6.3B Exchange Hot-Wallet Drain against Law 0"
          >
            <Flame className="w-3 h-3 text-rose-400" />
            <span>$6.3B Drain</span>
          </button>
          <button
            type="button"
            onClick={() => triggerReplay('DRIP_FEED_78')}
            className="px-2 py-1 rounded border border-white/12 bg-white/5 hover:bg-white/12 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Replay 78-tx sub-threshold drip-feed leaching attack"
          >
            Drip #78
          </button>
          <button
            type="button"
            onClick={() => triggerReplay('FLASH_LOAN_SWARM')}
            className="px-2 py-1 rounded border border-white/12 bg-white/5 hover:bg-white/12 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Replay 24-node Sybil Flash-Loan Swarm"
          >
            Flash Swarm
          </button>
          <button
            type="button"
            onClick={handleFetchDefiLlama}
            disabled={loadingOsint}
            className="px-2 py-1 rounded border border-sky-400/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ml-auto"
            title="Ingest real-world exploits from DefiLlama open API"
          >
            <Globe className="w-3 h-3" />
            <span>{loadingOsint ? 'Syncing…' : 'Live DefiLlama'}</span>
          </button>
        </div>
      )}

      {/* Monochrome Spatial Ripple Canvas */}
      <div className="relative flex-1 min-h-[135px] rounded-md overflow-hidden border border-white/12 bg-[#040507]">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          data-interactive="true"
          className="w-full h-full block cursor-crosshair"
          title="Click open field to emit wave; click any footprint to inspect forensic trail"
        />
        <div className="pointer-events-none absolute top-1.5 left-2 flex items-center gap-2 text-[9.5px] font-mono uppercase tracking-wider text-white/75">
          <span>
            {replayMode === 'LIVE'
              ? 'LIVE FOOTPRINTS'
              : `REPLAY -${(replayOffsetMs / 1000).toFixed(1)}s`}
          </span>
          <span className="text-white/35">·</span>
          <span className="tabular-nums text-white/55">{allRipples.length} waves</span>
          {bookmarkedCount > 0 && (
            <span className="text-amber-300 tabular-nums">★ {bookmarkedCount}</span>
          )}
        </div>
        {osintStatus && (
          <div className="pointer-events-none absolute top-1.5 right-2 text-[9.5px] font-mono text-sky-300/90">
            {osintStatus}
          </div>
        )}
      </div>

      {/* Time-Machine Scrubber Bar */}
      <div className="flex items-center gap-1.5 text-[10.5px] font-mono" data-interactive="true">
        <button
          type="button"
          onClick={() => {
            if (replayMode === 'LIVE') {
              setReplayMode('REPLAY');
              setReplayOffsetMs(8000);
              setIsReplayPlaying(true);
            } else {
              setIsReplayPlaying((p) => !p);
            }
          }}
          className="px-2 py-1 rounded border border-white/15 bg-white/5 hover:bg-white/12 text-slate-200 flex items-center gap-1 cursor-pointer transition-colors"
        >
          {replayMode === 'REPLAY' && isReplayPlaying ? (
            <Pause className="w-3 h-3" />
          ) : (
            <Play className="w-3 h-3" />
          )}
          <span>{replayMode === 'LIVE' ? 'Replay' : isReplayPlaying ? 'Pause' : 'Play'}</span>
        </button>

        <input
          type="range"
          min={0}
          max={20000}
          step={100}
          value={20000 - replayOffsetMs}
          onChange={(e) => {
            const val = 20000 - Number(e.target.value);
            setReplayOffsetMs(val);
            setReplayMode(val === 0 ? 'LIVE' : 'REPLAY');
            setIsReplayPlaying(false);
          }}
          aria-label="Scrub consequence ripple timeline"
          className="flex-1 accent-white h-1 bg-white/15 rounded cursor-pointer"
        />

        {replayMode === 'REPLAY' && (
          <button
            type="button"
            onClick={() => {
              setReplayMode('LIVE');
              setReplayOffsetMs(0);
              setIsReplayPlaying(false);
            }}
            className="px-2 py-1 rounded border border-white/15 bg-white/10 hover:bg-white/18 text-white cursor-pointer"
          >
            Live
          </button>
        )}
      </div>

      {/* Inline Forensic Trail Strip (when any wave is clicked) */}
      {selectedRipple && slotView === 'A' && (
        <div
          className="border-t border-white/10 pt-1.5 flex items-center justify-between gap-2 text-[10px] font-mono"
          data-interactive="true"
        >
          <div className="min-w-0">
            <div className="text-slate-100 truncate font-medium">
              {selectedRipple.counterparty} ·{' '}
              <span
                className={
                  selectedRipple.law0Verdict === 'CLAMPED_ZERO_LOSS' ||
                  selectedRipple.law0Verdict === 'ESTOP_HALTED'
                    ? 'text-emerald-400'
                    : 'text-slate-300'
                }
              >
                {selectedRipple.legacyLossUsd
                  ? `Legacy ${formatUsdCompact(selectedRipple.legacyLossUsd)} → Veklom $0`
                  : selectedRipple.law0Verdict}
              </span>
            </div>
            <div className="text-slate-400 truncate tabular-nums">
              Conf {(selectedRipple.confidence * 100).toFixed(1)}% · {selectedRipple.provenance}
              {selectedRipple.sha256Prefix ? ` · #${selectedRipple.sha256Prefix}` : ''}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                bus.toggleBookmark(selectedRipple.id);
                forceTick((n) => n + 1);
              }}
              title="Bookmark & sign ripple via WebCrypto ECDSA"
              className={`p-1 rounded border cursor-pointer transition-colors ${
                selectedRipple.bookmarked
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                  : 'border-white/12 bg-white/5 hover:bg-white/12 text-slate-300'
              }`}
            >
              {selectedRipple.bookmarked ? (
                <BookmarkCheck className="w-3.5 h-3.5" />
              ) : (
                <Bookmark className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onExportEvidence}
              title="Export FRE 902 signed audit bundle"
              className="p-1 rounded border border-white/12 bg-white/5 hover:bg-white/12 text-slate-300 hover:text-white cursor-pointer transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {!selectedRipple && slotView === 'A' && (
        <div className="border-t border-white/10 pt-1 flex items-center justify-between text-[10px] font-mono text-slate-400">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-400" />
            Click any footprint to inspect Law 0 verdict & sign proof
          </span>
        </div>
      )}
    </div>
  );
};
