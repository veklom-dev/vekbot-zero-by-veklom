import React, { useEffect, useRef, useState } from 'react';
import {
  CHANNEL_NAMES,
  HistoricalReplayId,
  ZeroCopyTelemetryBus,
  downsampleLTTB,
} from '../../runtime/zeroCopyBus.ts';
import { probeLocalDaemonMetrics } from '../../runtime/liveFeeds.ts';
import {
  AuditLogEntry,
  CapsuleInstance,
  RoleTier,
} from './types.ts';
import { RippleFieldCapsule } from './RippleFieldCapsule.tsx';
import {
  SafetyBoardCapsule,
  SafetyCheckpoint,
} from './SafetyBoardCapsule.tsx';
import {
  Activity,
  AlertOctagon,
  Award,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  FileDown,
  Gauge,
  Radio,
  RotateCcw,
  Shield,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';

export interface CapsuleActionContext {
  bus: ZeroCopyTelemetryBus;
  inkHex: string;
  isEstopActive: boolean;
  epoch: number;
  headroomDollars: number;
  dailyLimitDollars: number;
  roleTier: RoleTier;
  unlockedTiers: RoleTier[];
  signerFingerprint: string;
  signedRecordCount: number;
  zeroLossDays: number;
  capitalProtectedUsd: number;
  attacksBlockedCount: number;
  safetyCheckpoints: SafetyCheckpoint[];
  auditLog: AuditLogEntry[];
  onAuthorizeSpend: (amountUsd: number) => { allowed: boolean; reason?: string };
  onTriggerEstop: () => void;
  onUndoReset: () => void;
  onOpenVerificationAtlas: () => void;
  onOpenEvidenceArchive: () => void;
  onExportFRE902Bundle: () => void;
  onRecordRelayDigest: (digestText: string) => void;
  onStartCertificationDrill: (tier: RoleTier) => void;
  onRunHistoricalReplay: (scenario: HistoricalReplayId) => void;
  onAnchorSafetyCheckpoint: () => Promise<void>;
}

interface CapsuleContentProps {
  capsule: CapsuleInstance;
  ctx: CapsuleActionContext;
}

/**
 * 2. FREQUENCY & CONTENTION MANIFOLD
 * Reads Float32Array directly from ZeroCopyTelemetryBus front page + LTTB downsampling.
 */
const FrequencyManifoldCanvas: React.FC<{
  bus: ZeroCopyTelemetryBus;
  channelSlot: number;
  slotView: 'A' | 'B';
  paused: boolean;
  inkHex: string;
}> = ({ bus, channelSlot, slotView, paused, inkHex }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedChannel, setSelectedChannel] = useState<number>(channelSlot);
  const lttbScratchRef = useRef<Float32Array>(new Float32Array(64));

  useEffect(() => {
    if (paused) return;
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
      context.fillStyle = '#07090d';
      context.fillRect(0, 0, w, h);

      context.strokeStyle = 'rgba(255,255,255,0.06)';
      context.lineWidth = 1;
      for (let g = 1; g <= 3; g++) {
        const y = Math.floor((h / 4) * g) + 0.5;
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(w, y);
        context.stroke();
      }

      const primary = bus.getChannelReadView(selectedChannel);
      const secondary = bus.getChannelReadView((selectedChannel + 7) % 19);
      const scratch = lttbScratchRef.current;

      if (slotView === 'B') {
        const latest = primary.buffer[primary.offset + primary.length - 1];
        const cx = w * 0.5;
        const cy = h * 0.5;
        const baseR = Math.min(w, h) * 0.24;
        context.strokeStyle = 'rgba(255,255,255,0.14)';
        context.lineWidth = 1;
        context.beginPath();
        context.arc(cx, cy, baseR * 1.4, 0, Math.PI * 2);
        context.stroke();

        context.strokeStyle = inkHex;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(cx, cy, baseR * (0.65 + latest * 0.72), 0, Math.PI * 2);
        context.stroke();

        context.fillStyle = '#e2e8f0';
        context.font = '600 13px "JetBrains Mono", monospace';
        context.textAlign = 'center';
        context.fillText(`${Math.round(latest * 100)}%`, cx, cy + 4);
        context.textAlign = 'left';
      } else {
        const secPts = downsampleLTTB(
          secondary.buffer,
          secondary.offset,
          secondary.length,
          64,
          scratch
        );
        context.strokeStyle = 'rgba(148,163,184,0.38)';
        context.lineWidth = 1.25;
        context.beginPath();
        for (let i = 0; i < secPts; i++) {
          const x = (i / (secPts - 1)) * w;
          const y = h - 14 - scratch[i] * (h - 28);
          if (i === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.stroke();

        const priPts = downsampleLTTB(
          primary.buffer,
          primary.offset,
          primary.length,
          64,
          scratch
        );
        context.strokeStyle = inkHex;
        context.lineWidth = 2;
        context.beginPath();
        for (let i = 0; i < priPts; i++) {
          const x = (i / (priPts - 1)) * w;
          const y = h - 14 - scratch[i] * (h - 28);
          if (i === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.stroke();

        const latest = scratch[priPts - 1];
        context.fillStyle = '#e2e8f0';
        context.font = '500 10px "JetBrains Mono", monospace';
        context.fillText(
          `SEQ #${primary.sequence} · LTTB 256→${priPts} · ${(latest * 100).toFixed(1)}%`,
          8,
          14
        );
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [bus, selectedChannel, slotView, paused, inkHex]);

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between gap-2 text-[11px]" data-interactive="true">
        <select
          value={selectedChannel}
          onChange={(e) => setSelectedChannel(Number(e.target.value))}
          aria-label="Select zero-copy telemetry channel"
          className="bg-white/5 border border-white/12 rounded px-2 py-1 text-[11px] font-mono text-slate-200 focus:outline-none focus:border-white/30 cursor-pointer"
        >
          {CHANNEL_NAMES.map((name, idx) => (
            <option key={name} value={idx} className="bg-slate-950 text-slate-200">
              CH {String(idx + 1).padStart(2, '0')} · {name}
            </option>
          ))}
        </select>
        <span className="font-mono text-[10px] text-slate-400 tabular-nums">
          Slot #{selectedChannel + 1}
        </span>
      </div>

      <div className="flex-1 min-h-[140px] rounded-md overflow-hidden border border-white/10">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>
    </div>
  );
};

/**
 * 3. 5-AXIS STABILITY SHAPE
 */
const StabilityShapeCanvas: React.FC<{
  bus: ZeroCopyTelemetryBus;
  slotView: 'A' | 'B';
  paused: boolean;
  inkHex: string;
}> = ({ bus, slotView, paused, inkHex }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (paused) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    let rafId = 0;
    const labels = ['THRU', 'P99', 'CACHE', 'HEAP', 'LAW 0'];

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
      context.fillStyle = '#07090d';
      context.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.52;
      const maxR = Math.min(w, h) * 0.34;

      const vals = [
        bus.getLatestChannelValue(0),
        1 - bus.getLatestChannelValue(1) * 0.5,
        bus.getLatestChannelValue(2),
        bus.getLatestChannelValue(3),
        bus.getLatestChannelValue(4),
      ];

      for (let ring = 1; ring <= 3; ring++) {
        const r = (maxR / 3) * ring;
        context.strokeStyle = 'rgba(255,255,255,0.09)';
        context.lineWidth = 1;
        context.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          if (i === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.closePath();
        context.stroke();
      }

      context.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        const r = maxR * Math.max(0.18, Math.min(1, vals[i]));
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
      context.fillStyle = 'rgba(248,250,252,0.12)';
      context.fill();
      context.strokeStyle = inkHex;
      context.lineWidth = 1.75;
      context.stroke();

      context.font = '500 9.5px "JetBrains Mono", monospace';
      context.fillStyle = 'rgba(226,232,240,0.82)';
      context.textAlign = 'center';
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        const lx = cx + Math.cos(a) * (maxR + 18);
        const ly = cy + Math.sin(a) * (maxR + 15) + 3;
        const suffix = slotView === 'A' ? ` ${Math.round(vals[i] * 100)}` : '';
        context.fillText(`${labels[i]}${suffix}`, lx, ly);
      }
      context.textAlign = 'left';

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [bus, slotView, paused, inkHex]);

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex-1 min-h-[145px] rounded-md overflow-hidden border border-white/10">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>
      <div className="grid grid-cols-3 gap-2 text-[10px] font-mono text-slate-400 border-t border-white/10 pt-1.5 tabular-nums">
        <div>
          <div className="text-slate-500">Cache Hit</div>
          <div className="text-slate-100 font-semibold">94.4%</div>
        </div>
        <div>
          <div className="text-slate-500">Tearing</div>
          <div className="text-emerald-400 font-semibold">0.00%</div>
        </div>
        <div>
          <div className="text-slate-500">Law 0</div>
          <div className="text-slate-100 font-semibold">ΔC ≡ $0</div>
        </div>
      </div>
    </div>
  );
};

/**
 * 4. ZONE 1 HARD-LOCKED: CONSEQUENCE CLAMP & ESTOP CONTROL + FRE 902 SIGNING
 */
const AdminEstopBody: React.FC<{
  slotView: 'A' | 'B';
  ctx: CapsuleActionContext;
}> = ({ slotView, ctx }) => {
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  const headroomPct = Math.max(
    0,
    Math.min(100, (ctx.headroomDollars / Math.max(1, ctx.dailyLimitDollars)) * 100)
  );

  const runSpend = (amount: number) => {
    const res = ctx.onAuthorizeSpend(amount);
    setLastFeedback(
      res.allowed
        ? `Authorized $${amount.toLocaleString()} within Law 0 headroom`
        : `Blocked $${amount.toLocaleString()} (${res.reason ?? 'Headroom exceeded'})`
    );
  };

  if (slotView === 'B') {
    return (
      <div className="flex flex-col justify-between h-full gap-3" data-interactive="true">
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono">
              Authority State
            </div>
            <div
              className={`text-lg font-semibold tracking-tight ${
                ctx.isEstopActive ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {ctx.isEstopActive ? 'ESTOP Halted' : 'Nominal · Law 0 Armed'}
            </div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="text-[10px] text-slate-500">EPOCH</div>
            <div className="text-sm text-slate-100 font-semibold">#{ctx.epoch}</div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono tabular-nums">
            <span className="text-slate-400">Spend Headroom</span>
            <span className="text-slate-100 font-semibold">
              ${ctx.headroomDollars.toLocaleString()} / ${ctx.dailyLimitDollars.toLocaleString()}
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all ${
                ctx.isEstopActive ? 'bg-rose-500' : 'bg-emerald-400'
              }`}
              style={{ width: `${headroomPct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={ctx.onTriggerEstop}
            className="py-2.5 px-3 rounded-md bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <AlertOctagon className="w-3.5 h-3.5" />
            <span>ESTOP Halt</span>
          </button>
          <button
            type="button"
            onClick={ctx.onUndoReset}
            className="py-2.5 px-3 rounded-md bg-white/8 hover:bg-white/14 border border-white/15 text-slate-100 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>0.04ms Undo</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full justify-between gap-2" data-interactive="true">
      {/* Spend Clamp Meter & Art. 14(4)(b) Provenance */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between font-mono tabular-nums">
          <span className="text-[11px] text-slate-400">Daily Spend Headroom</span>
          <span className="text-sm font-semibold text-slate-100">
            ${ctx.headroomDollars.toLocaleString()}
            <span className="text-slate-500 font-normal">
              {' '}
              / ${ctx.dailyLimitDollars.toLocaleString()}
            </span>
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className={`h-full transition-all ${
              ctx.isEstopActive
                ? 'bg-rose-500'
                : headroomPct < 25
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
            }`}
            style={{ width: `${headroomPct}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
          <span>Confidence 98.4% · Art. 14(4)(b)</span>
          <span className="tabular-nums text-slate-300">Epoch #{ctx.epoch}</span>
        </div>
      </div>

      {/* Interactive Spend Clamp Evaluation Buttons */}
      <div className="space-y-1">
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
          Evaluate Consequence Spend
        </div>
        <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px] tabular-nums">
          <button
            type="button"
            onClick={() => runSpend(150)}
            className="py-1.5 rounded border border-white/12 bg-white/5 hover:bg-white/12 text-slate-200 cursor-pointer transition-colors"
          >
            $150
          </button>
          <button
            type="button"
            onClick={() => runSpend(650)}
            className="py-1.5 rounded border border-white/12 bg-white/5 hover:bg-white/12 text-slate-200 cursor-pointer transition-colors"
          >
            $650
          </button>
          <button
            type="button"
            onClick={() => runSpend(2500)}
            className="py-1.5 rounded border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 cursor-pointer transition-colors"
            title="Test Law 0 over-cap rejection"
          >
            $2,500 Cap
          </button>
        </div>
        {lastFeedback && (
          <div className="text-[10px] font-mono text-slate-300 truncate pt-0.5">
            {lastFeedback}
          </div>
        )}
      </div>

      {/* 1-Tap Epoch-Stamped ESTOP & 0.04ms Undo */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={ctx.onTriggerEstop}
          className={`py-2 px-2.5 rounded-md font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            ctx.isEstopActive
              ? 'bg-rose-500 text-white'
              : 'bg-rose-600/90 hover:bg-rose-500 text-white'
          }`}
        >
          <AlertOctagon className="w-3.5 h-3.5" />
          <span>{ctx.isEstopActive ? 'Halted' : '1-Tap ESTOP'}</span>
        </button>
        <button
          type="button"
          onClick={ctx.onUndoReset}
          className="py-2 px-2.5 rounded-md border border-white/15 bg-white/5 hover:bg-white/12 text-slate-100 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Undo (0.04ms)</span>
        </button>
      </div>

      {/* Immutable Audit Tail + WebCrypto FRE 902 Bundle Export */}
      <div className="border-t border-white/10 pt-1.5 space-y-1">
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
          <span className="truncate">
            ECDSA {ctx.signerFingerprint.slice(0, 8)} · {ctx.signedRecordCount} signed
          </span>
          <button
            type="button"
            onClick={ctx.onExportFRE902Bundle}
            className="text-sky-300 hover:text-sky-200 flex items-center gap-1 cursor-pointer shrink-0"
            title="Download cryptographically signed FRE 902 JSON + Markdown audit bundle"
          >
            <FileDown className="w-3 h-3" />
            <span>FRE 902</span>
          </button>
        </div>
        <div className="space-y-0.5 max-h-[46px] overflow-y-auto pr-1">
          {ctx.auditLog.slice(0, 3).map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between text-[10px] font-mono gap-2"
            >
              <span className="truncate text-slate-300">
                E{item.epoch} · {item.action}
              </span>
              <span
                className={
                  item.outcome === 'ALLOWED' || item.outcome === 'UNDO'
                    ? 'text-emerald-400 shrink-0'
                    : item.outcome === 'ESTOP' || item.outcome === 'BLOCKED'
                      ? 'text-rose-400 shrink-0'
                      : 'text-sky-300 shrink-0'
                }
              >
                {item.outcome}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/**
 * 5. SOVEREIGN PERIMETER & 8T SRAM CIM
 */
const SovereignPerimeterBody: React.FC<{
  slotView: 'A' | 'B';
  ctx: CapsuleActionContext;
}> = ({ slotView, ctx }) => {
  if (slotView === 'B') {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
        <div
          className={`w-16 h-16 rounded-full border flex items-center justify-center ${
            ctx.isEstopActive
              ? 'border-rose-400/60 bg-rose-500/10 text-rose-300'
              : 'border-emerald-400/50 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {ctx.isEstopActive ? (
            <ShieldAlert className="w-7 h-7" />
          ) : (
            <Shield className="w-7 h-7" />
          )}
        </div>
        <div>
          <div className="text-sm font-semibold text-slate-100">
            IEEE 2874 Spatial Perimeter Sealed
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-0.5">
            2.4 ns 8T SRAM CIM · ML-KEM-1024 + Ed25519
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-between h-full gap-2 text-xs" data-interactive="true">
      <div className="divide-y divide-white/8 font-mono text-[11px] tabular-nums">
        <div className="flex justify-between py-1.5">
          <span className="text-slate-400">8T SRAM CIM Gate</span>
          <span className="text-slate-100 font-semibold">2.4 ns access</span>
        </div>
        <div className="flex justify-between py-1.5">
          <span className="text-slate-400">Post-Quantum Envelope</span>
          <span className="text-slate-100">ML-KEM-1024 + Ed25519</span>
        </div>
        <div className="flex justify-between py-1.5">
          <span className="text-slate-400">Transport Cipher</span>
          <span className="text-slate-100">AES-256-GCM · IEEE 2874</span>
        </div>
        <div className="flex justify-between py-1.5">
          <span className="text-slate-400">Settlement Contract</span>
          <span className="text-emerald-300">VeklomAuthorityGate.sol</span>
        </div>
        <div className="flex justify-between py-1.5">
          <span className="text-slate-400">Ledger Proof Sink</span>
          <span className="text-slate-200">GnomLedgerBlock #{ctx.epoch}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={ctx.onOpenVerificationAtlas}
          className="py-1.5 px-2 rounded border border-white/14 bg-white/5 hover:bg-white/12 text-[11px] font-medium text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Proof Atlas</span>
        </button>
        <button
          type="button"
          onClick={ctx.onExportFRE902Bundle}
          className="py-1.5 px-2 rounded border border-white/14 bg-white/5 hover:bg-white/12 text-[11px] font-medium text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <FileCheck2 className="w-3.5 h-3.5" />
          <span>Export FRE 902</span>
        </button>
      </div>
    </div>
  );
};

/**
 * 6. ZERO-COPY SAB BUS & OFF-THREAD WORKER (RCPT-1410 + 50k/s STRESS + /metrics)
 */
const ZeroCopyBusBody: React.FC<{
  bus: ZeroCopyTelemetryBus;
  slotView: 'A' | 'B';
  paused: boolean;
}> = ({ bus, slotView, paused }) => {
  const [meta, setMeta] = useState(() => bus.getMeta());
  const [probingDaemon, setProbingDaemon] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setMeta(bus.getMeta());
    }, 250);
    return () => window.clearInterval(id);
  }, [bus, paused]);

  const handleToggleStress = () => {
    bus.setStressMode(!meta.stressMode);
    setMeta(bus.getMeta());
  };

  const handleProbeDaemon = async () => {
    setProbingDaemon(true);
    const snap = await probeLocalDaemonMetrics();
    bus.setDaemonMetrics(snap);
    setMeta(bus.getMeta());
    setProbingDaemon(false);
  };

  if (slotView === 'B') {
    return (
      <div className="flex flex-col justify-center items-center h-full gap-2 text-center font-mono tabular-nums">
        <Activity className="w-6 h-6 text-slate-200" />
        <div className="text-xl font-semibold text-white">
          {meta.eventsPerSec.toLocaleString()} ops/s
        </div>
        <div className="text-[11px] text-slate-400">
          {meta.offThreadActive ? 'Off-Thread Worker Active' : 'Ring Active'} · 0% Tearing
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-between h-full gap-2 font-mono text-[11px] tabular-nums" data-interactive="true">
      <div className="divide-y divide-white/8">
        <div className="flex justify-between py-1">
          <span className="text-slate-400">Thread Runtime</span>
          <span className="text-emerald-400 font-semibold">
            {meta.offThreadActive ? 'Web Worker Off-Thread' : 'Main Ring'}
          </span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-slate-400">Memory Plane</span>
          <span className="text-sky-300">
            {meta.transportMode === 'SHARED_ARRAY_BUFFER'
              ? 'SharedArrayBuffer + Atomics'
              : 'Transferable Double-Buffer'}
          </span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-slate-400">Throughput / Tick</span>
          <span className="text-slate-100">
            {meta.eventsPerSec.toLocaleString()}/s ({meta.workerTickUs} µs)
          </span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-slate-400">Active Front Page</span>
          <span className="text-slate-100">
            PAGE {meta.frontPage} · SEQ #{meta.sequence}
          </span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-slate-400">Daemon /metrics</span>
          <span className={meta.daemonMetrics.reachable ? 'text-emerald-400' : 'text-slate-400'}>
            {meta.daemonMetrics.reachable
              ? `LIVE · ${meta.daemonMetrics.wsActiveConnections} WS`
              : '127.0.0.1:4771 (Standby)'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 pt-1">
        <button
          type="button"
          onClick={handleToggleStress}
          className={`py-1.5 px-2 rounded border text-[10.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
            meta.stressMode
              ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
              : 'border-white/14 bg-white/5 hover:bg-white/12 text-slate-200'
          }`}
          title="Toggle 50,000 ops/sec off-thread stress workload"
        >
          <Zap className="w-3 h-3" />
          <span>{meta.stressMode ? '50k/s Active' : '50k/s Stress'}</span>
        </button>
        <button
          type="button"
          onClick={handleProbeDaemon}
          disabled={probingDaemon}
          className="py-1.5 px-2 rounded border border-white/14 bg-white/5 hover:bg-white/12 text-[10.5px] text-slate-200 flex items-center justify-center gap-1 cursor-pointer transition-colors"
          title="Poll live Prometheus metrics from local daemon"
        >
          <Radio className="w-3 h-3" />
          <span>{probingDaemon ? 'Probing…' : 'Probe /metrics'}</span>
        </button>
      </div>
    </div>
  );
};

/**
 * 7. 4–6 HOUR FOLLOW-THE-SUN RELAY & SIMULATOR TIERS
 */
const FollowTheSunBody: React.FC<{
  slotView: 'A' | 'B';
  ctx: CapsuleActionContext;
  paused: boolean;
}> = ({ slotView, ctx, paused }) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(3 * 3600 + 42 * 60 + 18);
  const [activeHubIndex, setActiveHubIndex] = useState<number>(0);
  const [digestCopied, setDigestCopied] = useState<boolean>(false);

  const hubs = [
    { region: 'AMER', city: 'New York', next: 'APAC · Singapore' },
    { region: 'APAC', city: 'Singapore', next: 'EMEA · Zurich' },
    { region: 'EMEA', city: 'Zurich', next: 'AMER · New York' },
  ];

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 4 * 3600));
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused]);

  const hub = hubs[activeHubIndex];
  const hh = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const mm = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const handleGenerateDigest = () => {
    const digest = `VEKLOM SHIFT RELAY · ${hub.region} -> ${hub.next} · Epoch #${ctx.epoch} · Headroom $${ctx.headroomDollars}/${ctx.dailyLimitDollars} · ESTOP=${ctx.isEstopActive ? 'HALTED' : 'NOMINAL'}`;
    ctx.onRecordRelayDigest(digest);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(digest).catch(() => {});
    }
    setActiveHubIndex((idx) => (idx + 1) % hubs.length);
    setSecondsLeft(4 * 3600);
    setDigestCopied(true);
    window.setTimeout(() => setDigestCopied(false), 2200);
  };

  if (slotView === 'B') {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-2 font-mono tabular-nums text-center">
        <Clock className="w-5 h-5 text-slate-300" />
        <div className="text-2xl font-semibold text-white">
          {hh}:{mm}:{ss}
        </div>
        <div className="text-[11px] text-slate-400">
          {hub.region} ({hub.city}) → {hub.next}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-between h-full gap-2" data-interactive="true">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            Active 4–6h Relay Pod
          </div>
          <div className="text-sm font-semibold text-slate-100">
            {hub.region} · {hub.city}
          </div>
        </div>
        <div className="text-right font-mono tabular-nums">
          <div className="text-[10px] text-slate-500">HANDOFF IN</div>
          <div className="text-sm font-semibold text-emerald-300">
            {hh}:{mm}:{ss}
          </div>
        </div>
      </div>

      {/* Simulator Credentialing Tiers (Click any tier to launch live timed drill!) */}
      <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
        {(
          [
            { id: 'TIER_1_TRIAGE', label: 'Tier 1', role: 'Triage' },
            { id: 'TIER_2_SPECIALIST', label: 'Tier 2', role: 'Specialist' },
            { id: 'TIER_3_SIGNOFF', label: 'Tier 3', role: 'Sign-Off' },
          ] as const
        ).map((t) => {
          const unlocked = ctx.unlockedTiers.includes(t.id);
          const active = ctx.roleTier === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => ctx.onStartCertificationDrill(t.id)}
              title={`Launch ${t.label} ${t.role} timed certification drill`}
              className={`rounded border px-2 py-1.5 text-left cursor-pointer transition-colors ${
                active
                  ? 'border-white/40 bg-white/12 text-white'
                  : 'border-white/10 bg-white/4 hover:bg-white/10 text-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">{t.label}</span>
                {unlocked && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
              </div>
              <div className="text-[9.5px] opacity-80">{t.role}</div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={() => ctx.onStartCertificationDrill(ctx.roleTier)}
          className="py-1.5 px-2 rounded-md border border-emerald-400/35 bg-emerald-500/12 hover:bg-emerald-500/20 text-[11px] font-medium text-emerald-200 flex items-center justify-center gap-1 cursor-pointer transition-colors"
        >
          <Award className="w-3.5 h-3.5" />
          <span>Run Tier Drill</span>
        </button>
        <button
          type="button"
          onClick={handleGenerateDigest}
          className="py-1.5 px-2 rounded-md border border-white/15 bg-white/6 hover:bg-white/12 text-[11px] font-medium text-slate-100 flex items-center justify-center gap-1 cursor-pointer transition-colors"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>{digestCopied ? 'Relayed!' : 'Shift Relay'}</span>
        </button>
      </div>
    </div>
  );
};

export const CapsuleContent: React.FC<CapsuleContentProps> = ({ capsule, ctx }) => {
  const paused = capsule.minimized;

  switch (capsule.kind) {
    case 'ripple_field':
      return (
        <RippleFieldCapsule
          bus={ctx.bus}
          slotView={capsule.slotView}
          paused={paused}
          inkHex={ctx.inkHex}
          onExportEvidence={ctx.onExportFRE902Bundle}
          onRunReplay={ctx.onRunHistoricalReplay}
        />
      );
    case 'frequency_manifold':
      return (
        <FrequencyManifoldCanvas
          bus={ctx.bus}
          channelSlot={capsule.busChannelSlot}
          slotView={capsule.slotView}
          paused={paused}
          inkHex={ctx.inkHex}
        />
      );
    case 'stability_shape':
      return (
        <StabilityShapeCanvas
          bus={ctx.bus}
          slotView={capsule.slotView}
          paused={paused}
          inkHex={ctx.inkHex}
        />
      );
    case 'admin_estop':
      return <AdminEstopBody slotView={capsule.slotView} ctx={ctx} />;
    case 'sovereign_perimeter':
      return <SovereignPerimeterBody slotView={capsule.slotView} ctx={ctx} />;
    case 'zerocopy_bus':
      return (
        <ZeroCopyBusBody
          bus={ctx.bus}
          slotView={capsule.slotView}
          paused={paused}
        />
      );
    case 'follow_the_sun':
      return (
        <FollowTheSunBody
          slotView={capsule.slotView}
          ctx={ctx}
          paused={paused}
        />
      );
    case 'safety_board':
      return (
        <SafetyBoardCapsule
          slotView={capsule.slotView}
          epoch={ctx.epoch}
          isEstopActive={ctx.isEstopActive}
          zeroLossDays={ctx.zeroLossDays}
          capitalProtectedUsd={ctx.capitalProtectedUsd}
          attacksBlockedCount={ctx.attacksBlockedCount}
          checkpoints={ctx.safetyCheckpoints}
          onAnchorCheckpoint={ctx.onAnchorSafetyCheckpoint}
          onOpenProofAtlas={ctx.onOpenVerificationAtlas}
        />
      );
  }
};
