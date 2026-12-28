/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * CORE TYPES: CapabilityLease, StateDelta, EpochNonce, ExecutionReceipt
 * Invariant: Law 0: Computational Possession != Consequence Authority
 */

export interface FreshJoinAuthorization {
  authorizerId: string;
  signature: string;
  issuerPublicKey: string;
  authorizedSources: string[];
}

export interface CapabilityLease {
  leaseId: string;
  epochNonce: string; // Serialized as decimal string for 64-bit integer parity across JSON
  scope: string;
  maxSpendMicroCents: string; // 64-bit unsigned integer (e.g. $10.00 = "1000000000")
  validAfter: number;
  validUntil: number;
  rootHash: string; // 32-byte lowercase hex (64 chars)
  issuerPublicKey: string; // Ed25519 public key in SPKI DER (hex) or raw public key hex
  signature?: string; // 64-byte Ed25519 detached signature in lowercase hex
  parentLease?: CapabilityLease;
  delegationDepth?: number;
  joinedSources?: string[];
  freshJoinAuthorization?: FreshJoinAuthorization;
}

export type DeltaOperation = 'INSERT' | 'UPDATE' | 'DELETE';

export interface StateDelta {
  deltaId: string;
  table: string;
  operation: DeltaOperation;
  key: string;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  consequenceValueMicroCents: string; // ΔC in micro-cents
  timestamp: number;
}

export interface EpochNonce {
  epoch: number;
  sequence: string; // Monotonic 64-bit sequence counter
  prevHash: string; // 32-byte lowercase hex
}

export type ExecutionStatus = 'COMMITTED' | 'REVERTED_FAIL_CLOSED' | 'DROPPED';

export interface ExecutionReceipt {
  receiptId: string;
  leaseId: string;
  epochNonce: string;
  status: ExecutionStatus;
  deltaC: string; // Strict ΔC ≡ 0 on any failure or quarantine
  stateRoot: string;
  timestamp: number;
  proofHash: string;
}
