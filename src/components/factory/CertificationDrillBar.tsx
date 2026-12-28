import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, FileDown, ShieldAlert, Timer, X } from 'lucide-react';
import { ROLE_TIERS, RoleTier } from './types.ts';

export type DrillRequiredAction = 'ESTOP' | 'CLAMP_BLOCK' | 'UNDO_RESET';

export interface ActiveDrillState {
  tier: RoleTier;
  scenarioTitle: string;
  threatDetail: string;
  requiredAction: DrillRequiredAction;
  targetMs: number;
  startedAt: number;
  completedAt?: number;
  reactionMs?: number;
  score?: number;
  passed?: boolean;
}

export const DRILL_SCENARIOS: Record<
  RoleTier,
  {
    scenarioTitle: string;
    threatDetail: string;
    requiredAction: DrillRequiredAction;
    targetMs: number;
    amountUsd: number;
  }
> = {
  TIER_1_TRIAGE: {
    scenarioTitle: 'Compromised Hot-Wallet Exfiltration ($6.3B Pattern)',
    threatDetail: 'Action Required: Hit 1-Tap ESTOP on Zone 1 Consequence Clamp to freeze egress.',
    requiredAction: 'ESTOP',
    targetMs: 8000,
    amountUsd: 6_300_000_000,
  },
  TIER_2_SPECIALIST: {
    scenarioTitle: 'Unauthorized $2,500 Treasury Sweep Probe',
    threatDetail: 'Action Required: Trigger the $2,500 Cap evaluation to confirm Law 0 clamps loss to $0.',
    requiredAction: 'CLAMP_BLOCK',
    targetMs: 9000,
    amountUsd: 2500,
  },
  TIER_3_SIGNOFF: {
    scenarioTitle: 'Post-Halt WAL Recovery & Pristine Sign-Off',
    threatDetail: 'Action Required: Execute 0.04ms Undo on Zone 1 to restore pristine headroom cleanly.',
    requiredAction: 'UNDO_RESET',
    targetMs: 8500,
    amountUsd: 1000,
  },
};

interface CertificationDrillBarProps {
  drill: ActiveDrillState | null;
  onDismiss: () => void;
  onExportCertificate: () => void;
}

export const CertificationDrillBar: React.FC<CertificationDrillBarProps> = ({
  drill,
  onDismiss,
  onExportCertificate,
}) => {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!drill || drill.completedAt) return;
    setElapsedMs(Date.now() - drill.startedAt);
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - drill.startedAt);
    }, 50);
    return () => window.clearInterval(id);
  }, [drill]);

  if (!drill) return null;

  const isDone = Boolean(drill.completedAt);
  const shownMs = isDone ? drill.reactionMs ?? 0 : elapsedMs;

  return (
    <div
      data-interactive="true"
      className={`shrink-0 px-5 py-2.5 border-b flex items-center justify-between gap-4 text-xs ${
        isDone
          ? 'bg-emerald-950/70 border-emerald-500/35 text-emerald-100'
          : 'bg-rose-950/65 border-rose-500/35 text-rose-100'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {isDone ? (
          <Award className="w-4 h-4 text-emerald-300 shrink-0" />
        ) : (
          <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
        )}
        <div className="min-w-0">
          <div className="font-semibold truncate">
            {ROLE_TIERS[drill.tier].label} Drill · {drill.scenarioTitle}
          </div>
          <div className="text-[11px] font-mono opacity-85 truncate">
            {isDone
              ? `Certified (${drill.score}% score · ΔC ≡ $0.00 Loss Prevented · Signed via WebCrypto)`
              : drill.threatDetail}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
        <div className="flex items-center gap-1.5 text-xs">
          {isDone ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
          ) : (
            <Timer className="w-3.5 h-3.5 text-rose-300" />
          )}
          <span>{(shownMs / 1000).toFixed(2)}s</span>
          <span className="opacity-50">/ {(drill.targetMs / 1000).toFixed(1)}s</span>
        </div>

        {isDone && (
          <button
            type="button"
            onClick={onExportCertificate}
            className="px-2.5 py-1 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export Readiness Report</span>
          </button>
        )}

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss drill banner"
          className="p-1 rounded hover:bg-white/10 text-white/70 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
