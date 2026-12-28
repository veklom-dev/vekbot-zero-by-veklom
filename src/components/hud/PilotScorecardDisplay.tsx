/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Shield,
  FileCheck2,
  Zap,
  TrendingDown,
  Building2,
  AlertCircle,
  Download,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import {
  createDefaultScorecard,
  evaluatePilotConversion,
  PilotScorecard,
} from '../../../core/compliance/pilot_scorecard.ts';

interface PilotScorecardDisplayProps {
  scorecard?: PilotScorecard;
  onExportContract?: () => void;
}

export const PilotScorecardDisplay: React.FC<PilotScorecardDisplayProps> = ({
  scorecard = createDefaultScorecard(),
  onExportContract,
}) => {
  const [activeWeekTab, setActiveWeekTab] = useState<number>(scorecard.currentWeek);
  const evaluation = evaluatePilotConversion(scorecard);

  const totalWeeks = 6;
  const progressPercent = Math.round((scorecard.currentWeek / totalWeeks) * 100);

  const getWeekPhase = (week: number) => {
    if (week <= 2) return { label: 'Phase 1: Alignment & Access', color: 'text-cyan-400', border: 'border-cyan-500/40' };
    if (week <= 4) return { label: 'Phase 2: In-Boundary Build', color: 'text-blue-400', border: 'border-blue-500/40' };
    return { label: 'Phase 3: Adversarial Stress & Decision', color: 'text-purple-400', border: 'border-purple-500/40' };
  };

  const handleExportJson = () => {
    if (onExportContract) {
      onExportContract();
      return;
    }
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(scorecard, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `Veklom_Pilot_Scorecard_${scorecard.pilotId}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="space-y-5 font-mono text-xs text-slate-200">
      {/* Header Banner: Enterprise Pilot Conversion Structure */}
      <div className="p-4 rounded-xl bg-slate-950/80 border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-lg">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-300">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-cyan-300">{scorecard.enterpriseName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800">
                Scorecard #{scorecard.pilotId}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-sans mt-0.5">
              Named Economic Buyer: <strong className="text-slate-200">{scorecard.economicBuyer.name}</strong> ({scorecard.economicBuyer.title})
              <span className="text-emerald-400 ml-1.5 font-bold">✓ C-Suite Budget Verified</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 bg-slate-900/90 px-3.5 py-2 rounded-xl border border-slate-800 text-[11px]">
          <div>
            <div className="text-[10px] text-slate-400">PILOT DEPOSIT</div>
            <div className="font-bold text-emerald-400">${scorecard.pilotDepositUsd.toLocaleString()}</div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-600" />
          <div>
            <div className="text-[10px] text-slate-400">100% CONVERSION CREDIT</div>
            <div className="font-bold text-cyan-300">${scorecard.annualContractValueUsd.toLocaleString()}/yr</div>
          </div>
        </div>
      </div>

      {/* 6-Week Progress Timeline (Progress-Bar Layout) */}
      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-cyan-400" />
            <span className="font-bold text-slate-200">6-WEEK CONVERSION TIMELINE</span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800">
              Week {scorecard.currentWeek} of 6 (In-Boundary Build)
            </span>
          </div>
          <span className="text-xs font-bold text-cyan-400">{progressPercent}% Elapsed</span>
        </div>

        {/* Multi-Segment Interactive Progress Bar */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-6 gap-1.5 h-3">
            {[1, 2, 3, 4, 5, 6].map((wk) => {
              const isPast = wk < scorecard.currentWeek;
              const isCurrent = wk === scorecard.currentWeek;
              return (
                <div
                  key={wk}
                  onClick={() => setActiveWeekTab(wk)}
                  className={`cursor-pointer rounded-full transition-all ${
                    isPast
                      ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]'
                      : isCurrent
                      ? 'bg-cyan-400 animate-pulse shadow-[0_0_12px_rgba(6,182,212,0.6)]'
                      : 'bg-slate-800 hover:bg-slate-700'
                  }`}
                  title={`Week ${wk}: ${getWeekPhase(wk).label}`}
                />
              );
            })}
          </div>

          {/* Week Labels & Phasing */}
          <div className="grid grid-cols-6 gap-1.5 text-[10px] text-center text-slate-400">
            {[1, 2, 3, 4, 5, 6].map((wk) => (
              <button
                key={wk}
                onClick={() => setActiveWeekTab(wk)}
                className={`py-1 rounded transition-colors ${
                  activeWeekTab === wk
                    ? 'text-cyan-300 font-bold bg-slate-900 border border-cyan-500/30'
                    : 'hover:text-slate-200'
                }`}
              >
                Wk {wk}
                {wk === scorecard.currentWeek && <span className="ml-0.5 text-cyan-400 font-bold">•</span>}
              </button>
            ))}
          </div>
        </div>

        {/* Phase Sub-Bar Description */}
        <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400 font-sans border-t border-slate-900">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            <span>Weeks 1–2: Alignment &amp; Read Access</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-400" />
            <span>Weeks 3–4: In-Boundary Staging</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-purple-400" />
            <span>Weeks 5–6: Stress Test &amp; Order Form</span>
          </div>
        </div>
      </div>

      {/* Selected Week Milestones */}
      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-900">
          <div className="flex items-center gap-2 text-slate-200 font-bold">
            <Clock className="w-4 h-4 text-blue-400" />
            <span>MILESTONE DETAILS: {getWeekPhase(activeWeekTab).label} (Week {activeWeekTab})</span>
          </div>
          <span className="text-[10px] text-slate-400">Click any week above to inspect requirements</span>
        </div>

        <div className="space-y-2">
          {scorecard.milestones
            .filter((m) => activeWeekTab >= m.weekStart && activeWeekTab <= m.weekEnd)
            .map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-200">{m.title}</span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                        m.status === 'COMPLETED'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : m.status === 'IN_PROGRESS'
                          ? 'bg-cyan-950 text-cyan-300 border border-cyan-800'
                          : 'bg-slate-900 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 font-sans">{m.description}</p>
                  <div className="flex items-center gap-3 text-[10px] text-slate-500 font-sans pt-1">
                    <span>Artifact: <code className="text-cyan-400">{m.evidenceArtifact}</code></span>
                    <span>•</span>
                    <span>Role: <strong className="text-slate-300">{m.assignedRole}</strong></span>
                    {m.completionDate && (
                      <>
                        <span>•</span>
                        <span className="text-emerald-400">Verified: {m.completionDate}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="shrink-0 mt-0.5">
                  {m.status === 'COMPLETED' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : m.status === 'IN_PROGRESS' ? (
                    <div className="w-5 h-5 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
                  ) : (
                    <Clock className="w-5 h-5 text-slate-600" />
                  )}
                </div>
              </div>
            ))}
        </div>
      </div>

      {/* Pre-Signed Decision Scorecard Thresholds Grid */}
      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-900">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-emerald-400" />
            <span className="font-bold text-slate-200">PRE-SIGNED DECISION THRESHOLDS (BINDING CRITERIA)</span>
          </div>
          <span className="text-[11px] text-emerald-400 font-bold">
            {evaluation.passedCount} of {evaluation.totalCount} Passed ({evaluation.readinessPercentage}%)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {scorecard.thresholds.map((t, idx) => (
            <div
              key={idx}
              className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1.5 hover:border-slate-700 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200 text-[11px]">{t.name}</span>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                    t.isPassing
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                      : 'bg-rose-950 text-rose-300 border border-rose-800'
                  }`}
                >
                  {t.isPassing ? 'PASSED (AUDITED)' : 'FAIL'}
                </span>
              </div>

              <div className="text-[10px] text-slate-400 font-sans space-y-0.5">
                <div>
                  <span className="text-slate-500">Target Threshold:</span>{' '}
                  <strong className="text-cyan-300">{t.targetThreshold}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Host Measured:</span>{' '}
                  <span className="text-emerald-400 font-mono">{t.measuredCurrent}</span>
                </div>
                <div className="text-[9px] text-slate-500 pt-0.5">
                  Citation: <code className="text-slate-400">{t.citationTest}</code>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Decision Rule & Automatic Conversion Action */}
      <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 flex flex-col md:flex-row items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span className="font-bold text-slate-200">SINGLE-RESCOPE DECISION RULE:</span>
            <span className="text-emerald-400 font-bold">{evaluation.verdict}</span>
          </div>
          <p className="text-[11px] text-slate-400 font-sans mt-0.5 max-w-xl">
            {evaluation.summary} If all thresholds pass on Day 30, the buyer signs the pre-drafted order form with the $20,000 fee credited as a deposit. Zero evaluation purgatory.
          </p>
        </div>

        <button
          onClick={handleExportJson}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-slate-950 font-bold transition-all shadow-[0_0_12px_rgba(6,182,212,0.3)] shrink-0 active:scale-95"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Scorecard (.json)</span>
        </button>
      </div>
    </div>
  );
};
