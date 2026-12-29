/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SpendClampEngine } from '../core/invariants/spend_clamp.ts';
import { EstopQuorumController } from '../vchip/quorum/estop.ts';
import { HistoricalReplayId, sharedTelemetryBus } from './runtime/zeroCopyBus.ts';
import { evidenceSigner } from './runtime/cryptoEvidence.ts';
import { CommandFactoryStage } from './components/factory/CommandFactoryStage.tsx';
import {
  DrawerSection,
  OnboardingDrawer,
} from './components/factory/OnboardingDrawer.tsx';
import {
  CommandPalette,
  PaletteCommand,
} from './components/factory/CommandPalette.tsx';
import {
  ActiveDrillState,
  CertificationDrillBar,
  DRILL_SCENARIOS,
  DrillRequiredAction,
} from './components/factory/CertificationDrillBar.tsx';
import { SafetyCheckpoint } from './components/factory/SafetyBoardCapsule.tsx';
import {
  AuditLogEntry,
  CAPSULE_CATALOG,
  CapsuleInstance,
  CapsuleKind,
  DRAFTING_THEMES,
  DraftingThemeId,
  FactoryBlueprintJSON,
  INK_PALETTE,
  InkColorId,
  InkStroke,
  OrthogonalBusLink,
  ROLE_TIERS,
  RoleTier,
  VERTICAL_PACKS,
  VerticalPackId,
  WorkspaceMode,
  autoArrangeCapsules,
  buildPackLayout,
  decodeBlueprintFromHash,
  encodeBlueprintToHash,
} from './components/factory/types.ts';
import { VerificationAtlasModal } from './components/hud/VerificationAtlasModal.tsx';
import { EvidenceArchiveModal } from './components/hud/EvidenceArchiveModal.tsx';
import { VekbotZeroEcosystemLanding } from './components/VekbotZeroEcosystemLanding.tsx';

const DAILY_LIMIT_USD = 1000;
const STORAGE_KEY = 'veklom_command_factory_prefs_v2';

interface SavedPrefs {
  theme: DraftingThemeId;
  ink: InkColorId;
  roleTier: RoleTier;
  verticalPack: VerticalPackId;
  mode: WorkspaceMode;
  unlockedTiers: RoleTier[];
}

function loadInitialPrefs(): SavedPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedPrefs>;
      return {
        theme: parsed.theme ?? 'clean-obsidian',
        ink: parsed.ink ?? 'chalk-white',
        roleTier: parsed.roleTier ?? 'TIER_2_SPECIALIST',
        verticalPack: parsed.verticalPack ?? 'PAYMENT_RAILS',
        mode: parsed.mode ?? 'WATCH',
        unlockedTiers: Array.isArray(parsed.unlockedTiers)
          ? (parsed.unlockedTiers as RoleTier[])
          : ['TIER_1_TRIAGE'],
      };
    }
  } catch {
    // Ignore storage access errors in restricted frames
  }
  return {
    theme: 'clean-obsidian',
    ink: 'chalk-white',
    roleTier: 'TIER_2_SPECIALIST',
    verticalPack: 'PAYMENT_RAILS',
    mode: 'WATCH',
    unlockedTiers: ['TIER_1_TRIAGE'],
  };
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function VekbotZeroCockpit({ onBackToEcosystem }: { onBackToEcosystem?: () => void }) {
  const hashBlueprint = useMemo(
    () => (typeof window !== 'undefined' ? decodeBlueprintFromHash(window.location.hash) : null),
    []
  );
  const initialPrefs = useMemo(() => loadInitialPrefs(), []);

  const [theme, setTheme] = useState<DraftingThemeId>(
    hashBlueprint?.theme ?? initialPrefs.theme
  );
  const [ink, setInk] = useState<InkColorId>(hashBlueprint?.ink ?? initialPrefs.ink);
  const [mode, setMode] = useState<WorkspaceMode>(
    hashBlueprint?.mode ?? initialPrefs.mode
  );
  const [roleTier, setRoleTier] = useState<RoleTier>(
    hashBlueprint?.roleTier ?? initialPrefs.roleTier
  );
  const [verticalPack, setVerticalPack] = useState<VerticalPackId>(
    hashBlueprint?.verticalPack ?? initialPrefs.verticalPack
  );
  const [unlockedTiers, setUnlockedTiers] = useState<RoleTier[]>(
    initialPrefs.unlockedTiers
  );
  const [zoom, setZoom] = useState<number>(1);

  const initialLayout = useMemo(() => {
    if (hashBlueprint) {
      return { capsules: hashBlueprint.capsules, links: hashBlueprint.links };
    }
    return buildPackLayout(
      initialPrefs.verticalPack,
      typeof window !== 'undefined' ? window.innerWidth : 1280
    );
  }, [hashBlueprint, initialPrefs.verticalPack]);

  const [capsules, setCapsules] = useState<CapsuleInstance[]>(initialLayout.capsules);
  const [links, setLinks] = useState<OrthogonalBusLink[]>(initialLayout.links);
  const [strokes, setStrokes] = useState<InkStroke[]>(hashBlueprint?.strokes ?? []);

  // Real invariant engines
  const spendClampRef = useRef<SpendClampEngine>(new SpendClampEngine(DAILY_LIMIT_USD));
  const estopRef = useRef<EstopQuorumController>(new EstopQuorumController(2, 3));

  const [epoch, setEpoch] = useState<number>(1410);
  const [isEstopActive, setIsEstopActive] = useState<boolean>(false);
  const [headroomDollars, setHeadroomDollars] = useState<number>(DAILY_LIMIT_USD);
  const [signerFingerprint, setSignerFingerprint] = useState<string>('ecdsa-init');
  const [signedRecordCount, setSignedRecordCount] = useState<number>(0);
  const [zeroLossDays] = useState<number>(30);
  const [capitalProtectedUsd, setCapitalProtectedUsd] = useState<number>(10_000_424);
  const [attacksBlockedCount, setAttacksBlockedCount] = useState<number>(20);
  const [safetyCheckpoints, setSafetyCheckpoints] = useState<SafetyCheckpoint[]>([
    {
      id: 'cp_boot_1410',
      epoch: 1410,
      timestamp: new Date().toISOString(),
      capitalProtectedUsd: 10_000_424,
      attacksBlocked: 20,
      sha256Prefix: 'rcpt14100000',
      verified: true,
      chainTarget: 'Base L2 Gate',
    },
  ]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeDrill, setActiveDrill] = useState<ActiveDrillState | null>(null);

  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([
    {
      id: 'aud_init_1410',
      epoch: 1410,
      timestamp: Date.now(),
      action: 'RCPT-1410 Zero-Copy Bus Armed',
      detail: 'SpendClamp $1,000 headroom initialized with Law 0 invariant',
      outcome: 'ALLOWED',
      provenance: 'VeklomAuthorityGate.sol',
    },
  ]);

  // On-demand drawers & modals (closed on arrival — zero arrival popups)
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [drawerSection, setDrawerSection] = useState<DrawerSection>('QUICK_SETUP');
  const [paletteOpen, setPaletteOpen] = useState<boolean>(false);
  const [isVerificationAtlasOpen, setIsVerificationAtlasOpen] = useState<boolean>(false);
  const [isEvidenceModalOpen, setIsEvidenceModalOpen] = useState<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Boot off-thread Web Worker telemetry bus & initial WebCrypto session signature
  useEffect(() => {
    sharedTelemetryBus.start();
    evidenceSigner
      .signPayload('SPEND_CLAMP', 1410, {
        action: 'SESSION_INIT_LAW0_ARMED',
        dailyLimitUsd: DAILY_LIMIT_USD,
        invariant: 'DeltaC === 0',
      })
      .then((rec) => {
        setSignerFingerprint(rec.keyFingerprint);
        setSignedRecordCount(evidenceSigner.getRecords().length);
      })
      .catch(() => {});

    return () => {
      sharedTelemetryBus.stop();
    };
  }, []);

  // Global Cmd/Ctrl+K hotkey for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Persist lightweight UI preferences & unlocked tiers
  useEffect(() => {
    try {
      const prefs: SavedPrefs = {
        theme,
        ink,
        roleTier,
        verticalPack,
        mode,
        unlockedTiers,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore quota/frame errors
    }
  }, [theme, ink, roleTier, verticalPack, mode, unlockedTiers]);

  const appendAudit = useCallback(
    (
      action: string,
      detail: string,
      outcome: AuditLogEntry['outcome'],
      nextEpoch: number,
      provenance: string
    ) => {
      setAuditLog((prev) => [
        {
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          epoch: nextEpoch,
          timestamp: Date.now(),
          action,
          detail,
          outcome,
          provenance,
        },
        ...prev.slice(0, 29),
      ]);
    },
    []
  );

  // Check if an operator action resolves the active Simulator Certification Drill
  const evaluateDrillCompletion = useCallback(
    (performedAction: DrillRequiredAction) => {
      setActiveDrill((prev) => {
        if (!prev || prev.completedAt || prev.requiredAction !== performedAction) {
          return prev;
        }
        const now = Date.now();
        const reactionMs = Math.max(80, now - prev.startedAt);
        const speedBonus = Math.max(0, 1 - reactionMs / (prev.targetMs * 1.4));
        const score = Math.min(100, Math.round(78 + speedBonus * 22));
        const passed = reactionMs <= prev.targetMs * 1.5;

        if (passed) {
          setUnlockedTiers((tiers) =>
            tiers.includes(prev.tier) ? tiers : [...tiers, prev.tier]
          );
          setRoleTier(prev.tier);
        }

        evidenceSigner
          .signPayload('CERTIFICATION_DRILL', epoch, {
            tier: prev.tier,
            scenario: prev.scenarioTitle,
            reactionMs,
            score,
            passed,
            law0LossUsd: 0,
          })
          .then((rec) => {
            setSignerFingerprint(rec.keyFingerprint);
            setSignedRecordCount(evidenceSigner.getRecords().length);
          })
          .catch(() => {});

        return {
          ...prev,
          completedAt: now,
          reactionMs,
          score,
          passed,
        };
      });
    },
    [epoch]
  );

  const handleStartCertificationDrill = useCallback(
    (tier: RoleTier) => {
      const spec = DRILL_SCENARIOS[tier];
      setMode('STUDIO');
      setActiveDrill({
        tier,
        scenarioTitle: spec.scenarioTitle,
        threatDetail: spec.threatDetail,
        requiredAction: spec.requiredAction,
        targetMs: spec.targetMs,
        startedAt: Date.now(),
      });

      sharedTelemetryBus.emitRipple({
        x: 0.48,
        y: 0.44,
        kind: 'DRILL_THREAT',
        amountUsd: spec.amountUsd,
        legacyLossUsd: spec.amountUsd,
        veklomLossUsd: 0,
        counterparty: `${ROLE_TIERS[tier].shortLabel} Drill Simulator`,
        label: spec.scenarioTitle,
        confidence: 0.997,
        provenance: `Timed Drill · Target ${(spec.targetMs / 1000).toFixed(1)}s`,
        law0Verdict: 'CLAMPED_ZERO_LOSS',
      });
    },
    []
  );

  const handleAuthorizeSpend = useCallback(
    (amountUsd: number): { allowed: boolean; reason?: string } => {
      if (isEstopActive) {
        sharedTelemetryBus.emitRipple({
          x: 0.5,
          y: 0.5,
          kind: 'CLAMP_BLOCK',
          amountUsd,
          legacyLossUsd: amountUsd,
          veklomLossUsd: 0,
          counterparty: 'Halted Consequence Plane',
          label: `Rejected $${amountUsd} during ESTOP`,
          confidence: 1.0,
          provenance: `Epoch #${epoch} · ESTOP Halt`,
          law0Verdict: 'ESTOP_HALTED',
        });
        appendAudit(
          `Blocked $${amountUsd} (ESTOP Active)`,
          'Consequence plane halted by quorum',
          'BLOCKED',
          epoch,
          'EstopQuorumController'
        );
        return { allowed: false, reason: 'ESTOP halted consequence plane' };
      }

      const res = spendClampRef.current.evaluateSpend(amountUsd);
      const remainingMicro = spendClampRef.current.getState().remainingHeadroomMicroCents;
      const remainingUsd = Math.max(0, Math.round(Number(remainingMicro) / 1_000_000));
      setHeadroomDollars(remainingUsd);
      sharedTelemetryBus.setSpendHeadroomPct((remainingUsd / DAILY_LIMIT_USD) * 100);

      const angle = Date.now() * 0.0023;
      const rx = 0.22 + ((Math.sin(angle) + 1) * 0.28);
      const ry = 0.22 + ((Math.cos(angle * 1.4) + 1) * 0.28);

      if (res.allowed) {
        sharedTelemetryBus.emitRipple({
          x: rx,
          y: ry,
          kind: 'SETTLEMENT',
          amountUsd,
          counterparty: 'Base L2 Settlement Sink',
          label: `Authorized $${amountUsd} Rail Spend`,
          confidence: 0.991,
          provenance: `Epoch #${epoch} · Law 0 Passed`,
          law0Verdict: 'PASSED',
        });
        appendAudit(
          `Authorized $${amountUsd}`,
          `Remaining headroom $${remainingUsd}`,
          'ALLOWED',
          epoch,
          'SpendClampEngine'
        );
        evidenceSigner
          .signPayload('SPEND_CLAMP', epoch, {
            action: `AUTHORIZED_$${amountUsd}`,
            remainingHeadroomUsd: remainingUsd,
          })
          .then((rec) => {
            setSignerFingerprint(rec.keyFingerprint);
            setSignedRecordCount(evidenceSigner.getRecords().length);
          })
          .catch(() => {});
        return { allowed: true };
      }

      sharedTelemetryBus.emitRipple({
        x: rx,
        y: ry,
        kind: 'CLAMP_BLOCK',
        amountUsd,
        legacyLossUsd: amountUsd,
        veklomLossUsd: 0,
        counterparty: 'Over-Cap Spend Request',
        label: `Law 0 Clamped $${amountUsd}`,
        confidence: 1.0,
        provenance: `Epoch #${epoch} · Over Headroom`,
        law0Verdict: 'CLAMPED_ZERO_LOSS',
      });
      appendAudit(
        `Clamped $${amountUsd}`,
        res.reason ?? 'Exceeded daily spend headroom',
        'BLOCKED',
        epoch,
        'SpendClampEngine'
      );
      evidenceSigner
        .signPayload('SPEND_CLAMP', epoch, {
          action: `CLAMPED_$${amountUsd}`,
          reason: res.reason ?? 'Exceeded daily spend headroom',
          law0LossUsd: 0,
        })
        .then((rec) => {
          setSignerFingerprint(rec.keyFingerprint);
          setSignedRecordCount(evidenceSigner.getRecords().length);
        })
        .catch(() => {});

      setCapitalProtectedUsd((v) => v + amountUsd);
      setAttacksBlockedCount((c) => c + 1);
      evaluateDrillCompletion('CLAMP_BLOCK');
      return { allowed: false, reason: res.reason };
    },
    [isEstopActive, epoch, appendAudit, evaluateDrillCompletion]
  );

  const handleTriggerEstop = useCallback(() => {
    estopRef.current.submitEstopVote({
      witnessId: 'operator_console',
      witnessRole: 'PHYSICAL_OPERATOR',
      clusterNodeId: 'node_factory_ui',
      timestamp: Date.now(),
      reason: 'MANUAL_EMERGENCY_STOP',
      signatureHex: 'operator_console_sig',
    });
    estopRef.current.submitEstopVote({
      witnessId: 'sentinel_quorum',
      witnessRole: 'SECURITY_AUDITOR',
      clusterNodeId: 'node_sentinel',
      timestamp: Date.now(),
      reason: 'MANUAL_EMERGENCY_STOP',
      signatureHex: 'sentinel_quorum_sig',
    });

    const nextEpoch = epoch + 1;
    setEpoch(nextEpoch);
    setIsEstopActive(true);
    sharedTelemetryBus.setEstopState(true);
    appendAudit(
      '1-Tap ESTOP Quorum Halted',
      '2-of-3 quorum latched consequence plane',
      'ESTOP',
      nextEpoch,
      'EstopQuorumController · Art. 14(4)(d)'
    );

    evidenceSigner
      .signPayload('ESTOP', nextEpoch, {
        action: 'ESTOP_QUORUM_HALTED',
        witnesses: 2,
        quorumThreshold: 2,
        law0LossUsd: 0,
      })
      .then((rec) => {
        setSignerFingerprint(rec.keyFingerprint);
        setSignedRecordCount(evidenceSigner.getRecords().length);
      })
      .catch(() => {});

    setAttacksBlockedCount((c) => c + 1);
    evaluateDrillCompletion('ESTOP');
  }, [epoch, appendAudit, evaluateDrillCompletion]);

  const handleUndoReset = useCallback(() => {
    estopRef.current.resetEmergency('RESET_AUTHORITY_COLD_KEY');
    spendClampRef.current = new SpendClampEngine(DAILY_LIMIT_USD);

    const nextEpoch = epoch + 1;
    setEpoch(nextEpoch);
    setIsEstopActive(false);
    setHeadroomDollars(DAILY_LIMIT_USD);
    sharedTelemetryBus.setSpendHeadroomPct(100);
    sharedTelemetryBus.setEstopState(false);
    sharedTelemetryBus.emitRipple({
      x: 0.5,
      y: 0.5,
      kind: 'LIQUIDITY_WAVE',
      amountUsd: DAILY_LIMIT_USD,
      counterparty: 'VirtualDB WAL Snapshot',
      label: '0.04ms VirtualDB Undo · Pristine Restored',
      confidence: 1.0,
      provenance: `Epoch #${nextEpoch} · WAL Rollback`,
      law0Verdict: 'PASSED',
    });
    appendAudit(
      '0.04ms VirtualDB Undo & Reset',
      'Restored pristine $1,000 headroom and cleared ESTOP',
      'UNDO',
      nextEpoch,
      'VirtualDB WAL Snapshot'
    );

    evidenceSigner
      .signPayload('SPEND_CLAMP', nextEpoch, {
        action: 'VIRTUALDB_UNDO_0_04MS',
        restoredHeadroomUsd: DAILY_LIMIT_USD,
      })
      .then((rec) => {
        setSignerFingerprint(rec.keyFingerprint);
        setSignedRecordCount(evidenceSigner.getRecords().length);
      })
      .catch(() => {});

    evaluateDrillCompletion('UNDO_RESET');
  }, [epoch, appendAudit, evaluateDrillCompletion]);

  const handleRecordRelayDigest = useCallback(
    (digestText: string) => {
      appendAudit(
        'Shift Handover Digest Relayed',
        digestText,
        'RELAY',
        epoch,
        'Follow-the-Sun 4h Relay'
      );
      evidenceSigner
        .signPayload('SHIFT_HANDOVER', epoch, {
          action: 'SHIFT_HANDOVER_RELAY',
          digest: digestText,
        })
        .then((rec) => {
          setSignerFingerprint(rec.keyFingerprint);
          setSignedRecordCount(evidenceSigner.getRecords().length);
        })
        .catch(() => {});
    },
    [epoch, appendAudit]
  );

  const handleExportFRE902Bundle = useCallback(async () => {
    try {
      const bundle = await evidenceSigner.buildFRE902Bundle(epoch);
      const markdown = evidenceSigner.formatSignedMarkdown(bundle);
      downloadTextFile(
        `veklom-fre902-bundle-E${epoch}.json`,
        JSON.stringify(bundle, null, 2),
        'application/json'
      );
      downloadTextFile(
        `veklom-audit-log-E${epoch}.md`,
        markdown,
        'text/markdown'
      );
      setSignerFingerprint(bundle.keyFingerprint);
      setSignedRecordCount(bundle.records.length);
      showToast(
        `Exported FRE 902 Bundle (JSON + MD · SHA-256 ${bundle.bundleSha256Hex.slice(0, 10)})`
      );
    } catch {
      showToast('Could not export FRE 902 bundle in this browser context.');
    }
  }, [epoch, showToast]);

  const handleAnchorSafetyCheckpoint = useCallback(async () => {
    const rec = await evidenceSigner.signPayload('SPEND_CLAMP', epoch, {
      action: 'SAFETY_BOARD_DAILY_ATTESTATION',
      zeroLossDays,
      capitalProtectedUsd,
      attacksBlockedCount,
      law0Invariant: 'DeltaC === 0',
      chainTarget: 'VeklomAuthorityGate.sol (Base L2)',
    });
    const verified = await evidenceSigner.verifyRecord(rec);
    const cp: SafetyCheckpoint = {
      id: rec.recordId,
      epoch,
      timestamp: rec.timestamp,
      capitalProtectedUsd,
      attacksBlocked: attacksBlockedCount,
      sha256Prefix: rec.sha256Hex.slice(0, 12),
      verified,
      chainTarget: 'Base L2 Gate',
    };
    setSafetyCheckpoints((prev) => [cp, ...prev.slice(0, 14)]);
    setSignerFingerprint(rec.keyFingerprint);
    setSignedRecordCount(evidenceSigner.getRecords().length);
    appendAudit(
      'Safety Board Checkpoint Anchored',
      `SHA-256 ${cp.sha256Prefix} · ECDSA ${verified ? 'Verified' : 'Signed'}`,
      'ALLOWED',
      epoch,
      'Base L2 Attestation'
    );
    showToast(
      `Anchored & Verified Safety Receipt (#${cp.sha256Prefix} · ΔC ≡ $0.00)`
    );
  }, [epoch, zeroLossDays, capitalProtectedUsd, attacksBlockedCount, appendAudit, showToast]);

  const handleRunHistoricalReplay = useCallback(
    (scenario: HistoricalReplayId) => {
      const replaySaved: Record<HistoricalReplayId, { title: string; usd: number; blocks: number }> = {
        BINANCE_6_3B: {
          title: 'Replaying $6.3B Hot-Wallet Drain vs Law 0 ($0.00 loss)',
          usd: 6_300_000_000,
          blocks: 4,
        },
        DRIP_FEED_78: {
          title: 'Replaying 78-tx Drip-Feed Leach Clamp',
          usd: 424,
          blocks: 2,
        },
        FLASH_LOAN_SWARM: {
          title: 'Replaying 24-Node Flash-Loan Swarm Slash',
          usd: 10_000_000,
          blocks: 6,
        },
      };
      const entry = replaySaved[scenario];
      setCapitalProtectedUsd((v) => v + entry.usd);
      setAttacksBlockedCount((c) => c + entry.blocks);
      showToast(entry.title);
    },
    [showToast]
  );

  const handleApplySetup = useCallback(
    (config: {
      roleTier: RoleTier;
      verticalPack: VerticalPackId;
      theme: DraftingThemeId;
      ink: InkColorId;
    }) => {
      setRoleTier(config.roleTier);
      setVerticalPack(config.verticalPack);
      setTheme(config.theme);
      setInk(config.ink);
      const layout = buildPackLayout(
        config.verticalPack,
        typeof window !== 'undefined' ? window.innerWidth : 1280
      );
      setCapsules(layout.capsules);
      setLinks(layout.links);
      setStrokes([]);
      setZoom(1);
    },
    []
  );

  const handleAutoAlign = useCallback(() => {
    setCapsules((prev) =>
      autoArrangeCapsules(prev, typeof window !== 'undefined' ? window.innerWidth : 1280)
    );
    showToast('Capsules snapped to 20px architectural grid');
  }, [showToast]);

  const handleResetLayout = useCallback(() => {
    const layout = buildPackLayout(
      verticalPack,
      typeof window !== 'undefined' ? window.innerWidth : 1280
    );
    setCapsules(layout.capsules);
    setLinks(layout.links);
    setStrokes([]);
    setZoom(1);
  }, [verticalPack]);

  const handleImportBlueprint = useCallback((blueprint: FactoryBlueprintJSON) => {
    setTheme(blueprint.theme);
    setInk(blueprint.ink);
    setMode(blueprint.mode);
    setRoleTier(blueprint.roleTier);
    setVerticalPack(blueprint.verticalPack);
    setCapsules(blueprint.capsules);
    setLinks(blueprint.links);
    setStrokes(blueprint.strokes);
  }, []);

  const currentBlueprint: FactoryBlueprintJSON = useMemo(
    () => ({
      version: 'veklom-command-factory/1.0',
      exportedAt: new Date().toISOString(),
      theme,
      ink,
      mode,
      roleTier,
      verticalPack,
      capsules,
      links,
      strokes,
    }),
    [theme, ink, mode, roleTier, verticalPack, capsules, links, strokes]
  );

  const handleCopyShareUrl = useCallback(() => {
    const hash = encodeBlueprintToHash(currentBlueprint);
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(fullUrl).catch(() => {});
    }
    showToast('Shareable Blueprint URL copied to clipboard');
  }, [currentBlueprint, showToast]);

  const handleAddCapsuleQuick = useCallback((kind: CapsuleKind) => {
    const spec = CAPSULE_CATALOG[kind];
    setCapsules((prev) => [
      ...prev,
      {
        id: `cap_${kind}_${Date.now().toString(36)}`,
        kind,
        title: spec.title,
        subtitle: spec.subtitle,
        zone: spec.zone,
        x: 60 + (prev.length % 5) * 20,
        y: 60 + (prev.length % 5) * 20,
        width: spec.defaultWidth,
        height: spec.defaultHeight,
        slotView: 'A',
        minimized: false,
        busChannelSlot: spec.defaultChannel,
      },
    ]);
  }, []);

  // Build ⌘K Command Palette actions across all 5 pillars
  const paletteCommands: PaletteCommand[] = useMemo(
    () => [
      {
        id: 'cmd_replay_binance',
        label: 'Replay Attack: $6.3B Hot-Wallet Drain vs Law 0',
        section: 'Ripple Time-Machine',
        keywords: 'binance hack exploit replay wave',
        run: () => {
          sharedTelemetryBus.runHistoricalReplay('BINANCE_6_3B');
          handleRunHistoricalReplay('BINANCE_6_3B');
        },
      },
      {
        id: 'cmd_replay_drip',
        label: 'Replay Attack: 78-Tx Drip-Feed Leaching Clamp',
        section: 'Ripple Time-Machine',
        keywords: 'smurf drip feed vector 06',
        run: () => {
          sharedTelemetryBus.runHistoricalReplay('DRIP_FEED_78');
          handleRunHistoricalReplay('DRIP_FEED_78');
        },
      },
      {
        id: 'cmd_replay_flash',
        label: 'Replay Attack: 24-Node Sybil Flash-Loan Swarm',
        section: 'Ripple Time-Machine',
        keywords: 'flash loan swarm slash vector 18',
        run: () => {
          sharedTelemetryBus.runHistoricalReplay('FLASH_LOAN_SWARM');
          handleRunHistoricalReplay('FLASH_LOAN_SWARM');
        },
      },
      {
        id: 'cmd_drill_t1',
        label: 'Launch Tier 1 Triage Certification Drill (ESTOP)',
        section: 'Simulator Certification',
        keywords: 'drill training studio tier 1',
        run: () => handleStartCertificationDrill('TIER_1_TRIAGE'),
      },
      {
        id: 'cmd_drill_t2',
        label: 'Launch Tier 2 Specialist Certification Drill (Spend Clamp)',
        section: 'Simulator Certification',
        keywords: 'drill training studio tier 2',
        run: () => handleStartCertificationDrill('TIER_2_SPECIALIST'),
      },
      {
        id: 'cmd_drill_t3',
        label: 'Launch Tier 3 Sign-Off Certification Drill (WAL Undo)',
        section: 'Simulator Certification',
        keywords: 'drill training studio tier 3',
        run: () => handleStartCertificationDrill('TIER_3_SIGNOFF'),
      },
      {
        id: 'cmd_anchor_safety',
        label: 'Anchor & Verify Zero-Loss Safety Board Receipt (Base L2)',
        section: 'Public Safety Proof',
        keywords: 'safety board days zero loss anchor blockchain receipt',
        run: () => {
          void handleAnchorSafetyCheckpoint();
        },
      },
      {
        id: 'cmd_export_fre902',
        label: 'Export Signed FRE 902(13)/(14) Courtroom Bundle (JSON + MD)',
        section: 'Cryptographic Evidence',
        keywords: 'fre 902 ecdsa audit log courtroom sign',
        run: () => {
          void handleExportFRE902Bundle();
        },
      },
      {
        id: 'cmd_share_url',
        label: 'Copy Shareable URL-Encoded Blueprint Link',
        section: 'Spatial Workspace',
        keywords: 'url share blueprint link hash',
        run: handleCopyShareUrl,
      },
      {
        id: 'cmd_auto_align',
        label: 'Snap & Auto-Align Capsules to 20px Drafting Grid',
        section: 'Spatial Workspace',
        keywords: 'align grid snap tidy layout',
        run: handleAutoAlign,
      },
      {
        id: 'cmd_stress_toggle',
        label: 'Toggle 50,000 ops/s Off-Thread Web Worker Stress Mode',
        section: 'Zero-Copy Runtime',
        keywords: 'worker 50k stress sab throughput',
        run: () => {
          const next = !sharedTelemetryBus.getMeta().stressMode;
          sharedTelemetryBus.setStressMode(next);
          showToast(
            next
              ? 'Off-thread Web Worker 50,000 ops/s stress mode active'
              : 'Web Worker returned to nominal rate'
          );
        },
      },
      {
        id: 'cmd_estop',
        label: 'Trigger 1-Tap ESTOP Quorum Halt',
        section: 'Zone 1 Authority',
        keywords: 'emergency stop halt freeze',
        run: handleTriggerEstop,
      },
      {
        id: 'cmd_undo',
        label: 'Execute 0.04 ms VirtualDB Undo & Restore Headroom',
        section: 'Zone 1 Authority',
        keywords: 'undo reset rollback restore',
        run: handleUndoReset,
      },
      ...(Object.keys(VERTICAL_PACKS) as VerticalPackId[]).map((id) => ({
        id: `cmd_pack_${id}`,
        label: `Load Pack: ${VERTICAL_PACKS[id].label}`,
        section: 'Vertical Packs',
        keywords: VERTICAL_PACKS[id].description,
        run: () =>
          handleApplySetup({
            roleTier,
            verticalPack: id,
            theme: VERTICAL_PACKS[id].recommendedTheme,
            ink,
          }),
      })),
      ...(Object.keys(DRAFTING_THEMES) as DraftingThemeId[]).map((id) => ({
        id: `cmd_theme_${id}`,
        label: `Drafting Theme: ${DRAFTING_THEMES[id].label}`,
        section: 'Visual Grid',
        keywords: 'theme grid background color',
        run: () => setTheme(id),
      })),
      ...(Object.keys(CAPSULE_CATALOG) as CapsuleKind[]).map((kind) => ({
        id: `cmd_add_${kind}`,
        label: `Add Capsule: ${CAPSULE_CATALOG[kind].title}`,
        section: 'Modular Capsule Factory',
        keywords: CAPSULE_CATALOG[kind].subtitle,
        run: () => handleAddCapsuleQuick(kind),
      })),
    ],
    [
      handleRunHistoricalReplay,
      handleStartCertificationDrill,
      handleAnchorSafetyCheckpoint,
      handleExportFRE902Bundle,
      handleCopyShareUrl,
      handleAutoAlign,
      handleTriggerEstop,
      handleUndoReset,
      handleApplySetup,
      handleAddCapsuleQuick,
      roleTier,
      ink,
      showToast,
    ]
  );

  const capsuleActionContext = useMemo(
    () => ({
      bus: sharedTelemetryBus,
      inkHex: INK_PALETTE[ink].hex,
      isEstopActive,
      epoch,
      headroomDollars,
      dailyLimitDollars: DAILY_LIMIT_USD,
      roleTier,
      unlockedTiers,
      signerFingerprint,
      signedRecordCount,
      zeroLossDays,
      capitalProtectedUsd,
      attacksBlockedCount,
      safetyCheckpoints,
      auditLog,
      onAuthorizeSpend: handleAuthorizeSpend,
      onTriggerEstop: handleTriggerEstop,
      onUndoReset: handleUndoReset,
      onOpenVerificationAtlas: () => setIsVerificationAtlasOpen(true),
      onOpenEvidenceArchive: () => setIsEvidenceModalOpen(true),
      onExportFRE902Bundle: () => {
        void handleExportFRE902Bundle();
      },
      onRecordRelayDigest: handleRecordRelayDigest,
      onStartCertificationDrill: handleStartCertificationDrill,
      onRunHistoricalReplay: handleRunHistoricalReplay,
      onAnchorSafetyCheckpoint: handleAnchorSafetyCheckpoint,
    }),
    [
      ink,
      isEstopActive,
      epoch,
      headroomDollars,
      roleTier,
      unlockedTiers,
      signerFingerprint,
      signedRecordCount,
      zeroLossDays,
      capitalProtectedUsd,
      attacksBlockedCount,
      safetyCheckpoints,
      auditLog,
      handleAuthorizeSpend,
      handleTriggerEstop,
      handleUndoReset,
      handleExportFRE902Bundle,
      handleRecordRelayDigest,
      handleStartCertificationDrill,
      handleRunHistoricalReplay,
      handleAnchorSafetyCheckpoint,
    ]
  );

  return (
    <div className="min-h-screen w-full bg-[#080a0f] text-slate-100 flex flex-col">
      {/* Sleek 3-Zone Top Bar */}
      <header className="h-14 shrink-0 px-5 border-b border-white/10 bg-[#080a0f]/95 backdrop-blur-md flex items-center justify-between gap-4 z-40">
        <div className="flex items-center gap-3 min-w-0">
          {onBackToEcosystem && (
            <button
              type="button"
              onClick={onBackToEcosystem}
              className="px-2.5 py-1 rounded border border-cyan-500/40 bg-cyan-950/30 hover:border-cyan-300 text-cyan-300 text-xs font-mono cursor-pointer shrink-0"
            >
              ← Ecosystem
            </button>
          )}
          <span className="text-[15px] font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Veklom
          </span>
          <span className="text-white/20 select-none">/</span>
          <span className="text-xs font-medium text-slate-300 truncate hidden sm:inline">
            {VERTICAL_PACKS[verticalPack].label}
          </span>
          <span className="text-white/20 select-none hidden md:inline">/</span>
          <span className="text-xs font-mono text-slate-400 whitespace-nowrap shrink-0 hidden md:inline tabular-nums">
            {ROLE_TIERS[roleTier].shortLabel} · E{epoch}
          </span>
        </div>

        <nav
          aria-label="Workspace controls"
          className="flex items-center gap-5 text-xs font-medium"
        >
          <button
            type="button"
            onClick={() => setMode((m) => (m === 'WATCH' ? 'STUDIO' : 'WATCH'))}
            className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors ${
              mode === 'STUDIO'
                ? 'text-white border-b border-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {mode === 'WATCH' ? 'Watch Mode' : 'Studio Mode'}
          </button>

          <button
            type="button"
            onClick={() => {
              setDrawerSection('QUICK_SETUP');
              setDrawerOpen(true);
            }}
            className="whitespace-nowrap shrink-0 py-1 text-slate-400 hover:text-white cursor-pointer transition-colors"
          >
            Vertical Packs
          </button>

          <button
            type="button"
            onClick={() => setIsVerificationAtlasOpen(true)}
            className="whitespace-nowrap shrink-0 py-1 text-slate-400 hover:text-white cursor-pointer transition-colors"
          >
            Proof Atlas
          </button>

          <button
            type="button"
            onClick={() => {
              setDrawerSection('BLUEPRINTS');
              setDrawerOpen(true);
            }}
            className="whitespace-nowrap shrink-0 py-1 text-slate-400 hover:text-white cursor-pointer transition-colors"
          >
            Blueprints
          </button>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            title="Open Command Palette (Cmd+K / Ctrl+K)"
            className="whitespace-nowrap shrink-0 px-2 py-0.5 rounded border border-white/14 bg-white/5 hover:bg-white/12 font-mono text-[11px] text-slate-300 cursor-pointer transition-colors"
          >
            ⌘K
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => {
              setDrawerSection('QUICK_SETUP');
              setDrawerOpen(true);
            }}
            className="h-8 px-3.5 rounded-md bg-white hover:bg-slate-200 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Quick Setup
          </button>
        </div>
      </header>

      {/* Non-Blocking Timed Simulator Certification Drill Bar (Active only during Drills) */}
      <CertificationDrillBar
        drill={activeDrill}
        onDismiss={() => setActiveDrill(null)}
        onExportCertificate={() => {
          void handleExportFRE902Bundle();
        }}
      />

      {/* Zero-Tab Spatial Command Factory Stage */}
      <CommandFactoryStage
        theme={theme}
        ink={ink}
        mode={mode}
        zoom={zoom}
        capsules={capsules}
        links={links}
        strokes={strokes}
        ctx={capsuleActionContext}
        onChangeTheme={setTheme}
        onChangeInk={setInk}
        onChangeMode={setMode}
        onChangeZoom={setZoom}
        onUpdateCapsules={setCapsules}
        onUpdateLinks={setLinks}
        onUpdateStrokes={setStrokes}
        onAutoAlign={handleAutoAlign}
        onResetLayout={handleResetLayout}
        onOpenBlueprints={() => {
          setDrawerSection('BLUEPRINTS');
          setDrawerOpen(true);
        }}
      />

      {/* Subtle Transient Toast Confirmation */}
      {toastMessage && (
        <div
          role="status"
          className="fixed top-16 right-5 z-50 px-3.5 py-2 rounded-lg bg-[#0b0e14]/95 border border-white/18 text-xs font-mono text-slate-100 shadow-xl backdrop-blur-md"
        >
          {toastMessage}
        </div>
      )}

      {/* ⌘K Instant Command Palette */}
      <CommandPalette
        isOpen={paletteOpen}
        commands={paletteCommands}
        onClose={() => setPaletteOpen(false)}
      />

      {/* On-Demand 28-Second Setup & Blueprints / FRE 902 Drawer */}
      <OnboardingDrawer
        isOpen={drawerOpen}
        initialSection={drawerSection}
        currentRole={roleTier}
        currentPack={verticalPack}
        currentTheme={theme}
        currentInk={ink}
        currentBlueprint={currentBlueprint}
        signerFingerprint={signerFingerprint}
        signedRecordCount={signedRecordCount}
        onClose={() => setDrawerOpen(false)}
        onApplySetup={handleApplySetup}
        onImportBlueprint={handleImportBlueprint}
        onExportFRE902Bundle={() => {
          void handleExportFRE902Bundle();
        }}
      />

      {/* Deep Verification Proof & FRE 902 Evidence Vault Modals */}
      <VerificationAtlasModal
        isOpen={isVerificationAtlasOpen}
        onClose={() => setIsVerificationAtlasOpen(false)}
      />

      <EvidenceArchiveModal
        isOpen={isEvidenceModalOpen}
        onClose={() => setIsEvidenceModalOpen(false)}
        epoch={epoch}
      />
    </div>
  );
}

export default function App() {
  const [showCockpit, setShowCockpit] = useState(false);
  if (showCockpit) {
    return <VekbotZeroCockpit onBackToEcosystem={() => setShowCockpit(false)} />;
  }
  return <VekbotZeroEcosystemLanding onOpenCockpit={() => setShowCockpit(true)} />;
}
