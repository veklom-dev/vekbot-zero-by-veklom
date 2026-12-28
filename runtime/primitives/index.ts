/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * VEKLOM 24-Paper Mathematical Primitives Registry (Layers 1-5)
 * Exports all 23 primitive classes, types, and errors cleanly with zero external dependencies.
 */

export {
  DrcSemigroupComposer,
  KillingWordDetector,
  AmlCapabilityLattice,
  RamifiedRecurrenceDag,
  type CapabilityMorphism,
  type DrcComposeFailureReason,
  type DrcComposeResult,
  type DrcChainResult,
} from './layer1_gates.ts';

export {
  CauchyFluxLedger,
  KPositivityBarrier,
  DiscreteCarlemanBound,
} from './layer2_conservation.ts';

export {
  ConstructiveTriState,
  ProvabilityModalGate,
  ScottDomainCrdt,
  LrMultisemigroupLedger,
  EpistemicConflictError,
  ScottConflictError,
  type TriDecision,
  type TriLifecyclePhase,
  type P5FinalityState,
  type EvidenceAssuranceClass,
  type ScottPrimitive,
  type ScottValue,
} from './layer3_epistemic.ts';

export {
  ParetoCeilingConjugate,
  LiquidBinWallCrossing,
  ToricGitStrata,
  HornDlGuard,
  BinaryCspHubBound,
  type RouteCandidate,
  type BinaryCspConstraint,
} from './layer4_routing.ts';

export {
  SternBrocotRational,
  HopfMultiIndex,
  CatalyticLogspaceScratch,
  CliffordSpinorLut,
  SlNSpiderRewriter,
  KalmanControllabilityMonitor,
  ErgodicSumsetBurstDetector,
  type HopfDagNode,
  type SpiderNode,
  type SpiderEdge,
  type SpiderGraph,
} from './layer5_hardware.ts';
