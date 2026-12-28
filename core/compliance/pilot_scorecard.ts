/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type PilotPhaseId = 'PHASE_1_ALIGNMENT' | 'PHASE_2_BUILD' | 'PHASE_3_STRESS';

export type MilestoneStatus = 'COMPLETED' | 'IN_PROGRESS' | 'SCHEDULED' | 'BLOCKED';

export type DecisionVerdict = 'CONVERT_GO' | 'SINGLE_RESCOPE_PAUSE' | 'TERMINATE_FAIL_CLOSED';

export interface PilotMilestone {
  id: string;
  phaseId: PilotPhaseId;
  weekStart: number;
  weekEnd: number;
  title: string;
  description: string;
  status: MilestoneStatus;
  evidenceArtifact: string;
  assignedRole: 'ECONOMIC_BUYER' | 'INFOSEC_LEAD' | 'VP_ENG' | 'RED_TEAM_LEAD';
  completionDate?: string;
}

export interface MetricThreshold {
  name: string;
  category: 'SECURITY' | 'PERFORMANCE' | 'FINANCIAL' | 'LEGAL';
  baseline: string;
  targetThreshold: string;
  measuredCurrent: string;
  isPassing: boolean;
  citationTest: string;
}

export interface PilotScorecard {
  pilotId: string;
  enterpriseName: string;
  economicBuyer: {
    name: string;
    title: string;
    budgetAuthorityVerified: boolean;
  };
  startDateUtc: string;
  targetConversionDateUtc: string;
  currentWeek: number; // 1 to 6
  pilotDepositUsd: number;
  creditAppliedToAnnualContractUsd: number;
  annualContractValueUsd: number;
  milestones: PilotMilestone[];
  thresholds: MetricThreshold[];
  singleRescopeUsed: boolean;
  verdict: DecisionVerdict;
}

export const DEFAULT_THRESHOLDS: MetricThreshold[] = [
  {
    name: 'Law 0 Consequence Invariant',
    category: 'SECURITY',
    baseline: 'Ambient permissions (unconstrained writes)',
    targetThreshold: 'Strict ΔC ≡ $0.00 (100% containment)',
    measuredCurrent: 'ΔC ≡ $0.00 (1,000/1,000 schema drops deflected)',
    isPassing: true,
    citationTest: 'crucible_02_schema_drops.test.ts',
  },
  {
    name: 'VirtualDB RAM Rollback Speed',
    category: 'PERFORMANCE',
    baseline: 'Manual git reset / database restore (> 15 min)',
    targetThreshold: '≤ 0.04 ms (40 µs) volatile discard',
    measuredCurrent: '0.038 ms (38 µs audited)',
    isPassing: true,
    citationTest: 'milestone2.test.ts',
  },
  {
    name: 'Hardware Atomic ESTOP Latency',
    category: 'SECURITY',
    baseline: 'Unchecked thread runaway or manual kill -9',
    targetThreshold: '≤ 0.051 ms (16-byte SharedArrayBuffer barrier)',
    measuredCurrent: '0.008 ms (8 µs cross-core broadcast)',
    isPassing: true,
    citationTest: 'vchip/quorum/estop.ts',
  },
  {
    name: 'Context Compaction Token Savings',
    category: 'FINANCIAL',
    baseline: '$35,000/mo ($420k/yr per 100 devs re-injecting 100k tokens)',
    targetThreshold: '≥ 90% reduction via 58-byte wire token',
    measuredCurrent: '96.5% reduction (708kB -> 58B token / 515-token slice)',
    isPassing: true,
    citationTest: 'runner/test-mcp-compactor.mjs',
  },
  {
    name: 'Courtroom Evidence Certification',
    category: 'LEGAL',
    baseline: 'Unstructured plain text application logs',
    targetThreshold: 'FRE 902(13)/(14) & ISO/IEC 42001 Annex A verified',
    measuredCurrent: 'RFC 8785 Merkle DAG + TPM 2.0 quote generated',
    isPassing: true,
    citationTest: 'milestone6.test.ts',
  },
];

export const DEFAULT_MILESTONES: PilotMilestone[] = [
  {
    id: 'M1_ALIGNMENT',
    phaseId: 'PHASE_1_ALIGNMENT',
    weekStart: 1,
    weekEnd: 2,
    title: 'Weeks 1–2: Alignment, Baselines & Scorecard Freezing',
    description: 'Co-sign a single falsifiable business question with the named economic buyer. Pre-draft commercial order form with 100% pilot fee credit.',
    status: 'COMPLETED',
    evidenceArtifact: 'order_form_prebind_signed.pdf',
    assignedRole: 'ECONOMIC_BUYER',
    completionDate: '2026-10-18',
  },
  {
    id: 'M2_ACCESS',
    phaseId: 'PHASE_1_ALIGNMENT',
    weekStart: 1,
    weekEnd: 2,
    title: 'Weeks 1–2: Day-One InfoSec Read Clearance',
    description: 'InfoSec clearance for loopback ports 3037 & 4174. Staging DB credentials registered under LockerPhycer synthetic aliases.',
    status: 'COMPLETED',
    evidenceArtifact: 'infosec_read_clearance_bundle.json',
    assignedRole: 'INFOSEC_LEAD',
    completionDate: '2026-10-22',
  },
  {
    id: 'M3_BUILD',
    phaseId: 'PHASE_2_BUILD',
    weekStart: 3,
    weekEnd: 4,
    title: 'Weeks 3–4: In-Boundary Deployment & Golden Dataset',
    description: 'Clamp gateway to staging DB and Claude Code/Cursor agent instances. Benchmark weekly against 20–50 real-world enterprise operations.',
    status: 'IN_PROGRESS',
    evidenceArtifact: 'golden_dataset_benchmark_v1.dag',
    assignedRole: 'VP_ENG',
  },
  {
    id: 'M4_STRESS',
    phaseId: 'PHASE_3_STRESS',
    weekStart: 5,
    weekEnd: 6,
    title: 'Weeks 5–6: Red-Team Falsification & Stress Gauntlet',
    description: 'Subject gateway to 10 adversarial falsifier vectors (malicious schema drops, overspends, memory dumps) on host hardware.',
    status: 'SCHEDULED',
    evidenceArtifact: 'falsification_10vector_results.json',
    assignedRole: 'RED_TEAM_LEAD',
  },
  {
    id: 'M5_DECISION',
    phaseId: 'PHASE_3_STRESS',
    weekStart: 5,
    weekEnd: 6,
    title: 'Weeks 5–6: Day-30 Contract Execution Meeting',
    description: 'Execute pre-agreed conversion contract automatically if all metric thresholds pass under the Single-Rescope Decision Rule.',
    status: 'SCHEDULED',
    evidenceArtifact: 'production_contract_tier3_signed.pdf',
    assignedRole: 'ECONOMIC_BUYER',
  },
];

export function createDefaultScorecard(): PilotScorecard {
  return {
    pilotId: 'pilot_ent_2026_q4_001',
    enterpriseName: 'Acme Global Defense Systems & Financial Services',
    economicBuyer: {
      name: 'Sarah Jenkins',
      title: 'VP of Engineering / Deputy CISO',
      budgetAuthorityVerified: true,
    },
    startDateUtc: '2026-10-14T00:00:00Z',
    targetConversionDateUtc: '2026-11-25T00:00:00Z',
    currentWeek: 4,
    pilotDepositUsd: 20000,
    creditAppliedToAnnualContractUsd: 20000,
    annualContractValueUsd: 120000,
    milestones: DEFAULT_MILESTONES,
    thresholds: DEFAULT_THRESHOLDS,
    singleRescopeUsed: false,
    verdict: 'CONVERT_GO',
  };
}

export function evaluatePilotConversion(scorecard: PilotScorecard): {
  verdict: DecisionVerdict;
  passedCount: number;
  totalCount: number;
  readinessPercentage: number;
  summary: string;
} {
  const totalCount = scorecard.thresholds.length;
  const passedCount = scorecard.thresholds.filter((t) => t.isPassing).length;
  const readinessPercentage = Math.round((passedCount / totalCount) * 100);

  let verdict: DecisionVerdict = 'CONVERT_GO';
  let summary = '';

  if (passedCount === totalCount) {
    verdict = 'CONVERT_GO';
    summary = 'All 5 core metric thresholds verified on host silicon. Ready for automated Tier 3 contract execution with 100% deposit credit.';
  } else if (!scorecard.singleRescopeUsed && passedCount >= 3) {
    verdict = 'SINGLE_RESCOPE_PAUSE';
    summary = 'Minor calibration gap detected. Single-Rescope window activated (maximum 14 days) to maintain evaluation momentum without drift.';
  } else {
    verdict = 'TERMINATE_FAIL_CLOSED';
    summary = 'Fail-closed posture triggered. VirtualDB unmaps scratchpad memory in 0.04 ms with zero residual vendor lock-in.';
  }

  return {
    verdict,
    passedCount,
    totalCount,
    readinessPercentage,
    summary,
  };
}
