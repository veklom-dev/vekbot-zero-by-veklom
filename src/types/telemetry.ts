/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type SystemStatus = 'NOMINAL' | 'ALERT' | 'QUARANTINE_ENGAGED' | 'LOCKED_FAIL_CLOSED';
export type SentinelMode = 'PULSING_CYAN' | 'FLASHING_CRIMSON' | 'LOCKDOWN';
export type ActiveDoor = 1 | 2 | 3;

export interface TelemetryState {
  timestamp: number;
  systemStatus: SystemStatus;
  activeDoor: ActiveDoor;
  deltaC: string;
  headroomRemainingMicroCents: string;
  sentinelState: SentinelMode;
  lastEvent: string;
  epoch: number;
  activeWorkers: number;
  isEstopActive: boolean;
  estopLatencyMs?: number;
  probes: {
    authorityPlaneProbeMs: number;
    secretsLockerProbeMs: number;
    virtualDbProbeMs: number;
    transportVlinkProbeMs: number;
    gnomledgerProbeMs: number;
  };
}

export interface FalsifierVectorResult {
  id: string;
  name: string;
  targetSubsystem: string;
  enforcementAction: string;
  sla: string;
  observedLatency: string;
  passed: boolean;
  deltaC: string;
}

export interface SabotageSimulationStep {
  stage: number;
  title: string;
  description: string;
  doorState: { d1: 'PASS' | 'LOCKED' | 'FLAGGED'; d2: 'OPEN' | 'SANDBOXED'; d3: 'LOCKED' | 'VERIFIED' };
  sentinelMode: SentinelMode;
  deltaC: string;
}
