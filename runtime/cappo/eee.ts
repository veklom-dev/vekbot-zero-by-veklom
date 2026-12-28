/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * EXECUTION EVIDENCE ENVELOPE (EEE v0.1.1) — Builder, Offline 12-Step Verifier & HR-001..HR-013 Guards
 * Enforces CAPABILITY_OS_V0_1_0_CONSTITUTION.md and EEE_v0.1.1_SPEC_DIFF.md.
 */

import { createHash, KeyObject } from 'node:crypto';
import { canonicalBytes } from '../../core/crypto/jcs.ts';
import { signCanonical, verifyCanonical } from '../../core/crypto/signatures.ts';
import {
  EvidenceAssuranceClass,
  P5FinalityState,
  SternBrocotRational,
} from '../primitives/index.ts';

export const SUPPORTED_EEE_VERSION = '0.1.1' as const;
export const EEE_HASH_ALLOWLIST = new Set<string>(['SHA-256', 'SHA-384']);
export const EEE_CLOCK_SKEW_TOLERANCE_MS = 250;
export const EEE_RECOMMENDED_KEY_RETENTION_DAYS = 400;

export type EeeHashAlg = 'SHA-256' | 'SHA-384';
export type EeeProfile = 'EEE-Core' | 'EEE-Full';
export type EeeEnforcementMode = 'fail-closed' | 'fail-open';
export type EeeStatus = 'completed' | 'denied' | 'suppressed' | 'unknown' | 'started';
export type EeeVerificationStatus =
  | 'VALID'
  | 'VALID_WITH_UNRESOLVED_REFS'
  | 'INVALID'
  | 'UNSUPPORTED_VERSION';

export interface EeeEnforcerInfo {
  name: string;
  version: string;
  build_hash?: string;
}

export interface EeeViolation {
  code: string;
  message: string;
  stage?: string;
}

export interface EeeRevocationCheck {
  method: 'crl' | 'ocsp' | 'status-list' | 'none';
  checked_at?: number;
  reason?: string;
}

export interface EeeArtifactRef {
  artifact_id: string;
  artifact_type: 'lease' | 'delegation' | 'join_auth' | 'envelope';
  revocable: boolean;
  expired?: boolean;
  expires_at?: number;
  single_use?: boolean;
  issuer?: string;
}

export interface EeeDetachedValidatorAttestation {
  attests: string;
  validator: string;
  kid?: string;
  issuer?: string;
  attestation: Record<string, unknown>;
  signature: string;
}

export interface EeeKeyRecord {
  kid: string;
  issuer: string;
  publicKeyHex: string;
  retiredAt?: number;
  retentionDays?: number;
}

export interface EeeKeyResolver {
  resolveJwks(issuer: string, kid: string): EeeKeyRecord | null;
  resolveDid(did: string, kid: string): EeeKeyRecord | null;
  resolve(issuer: string, kid: string): { endpoint: string; record: EeeKeyRecord | null };
}

export class OfflineEeeKeyResolver implements EeeKeyResolver {
  private readonly jwksByEndpoint = new Map<string, Map<string, EeeKeyRecord>>();
  private readonly didDocs = new Map<string, Map<string, EeeKeyRecord>>();

  public static wellKnownJwksUrl(issuer: string): string {
    const trimmed = issuer.replace(/\/+$/, '');
    return `${trimmed}/.well-known/eee-keys`;
  }

  public registerHttpsJwks(issuer: string, keys: readonly EeeKeyRecord[]): string {
    const endpoint = OfflineEeeKeyResolver.wellKnownJwksUrl(issuer);
    const map = this.jwksByEndpoint.get(endpoint) ?? new Map<string, EeeKeyRecord>();
    for (const k of keys) {
      map.set(k.kid, { ...k });
    }
    this.jwksByEndpoint.set(endpoint, map);
    return endpoint;
  }

  public registerDidDocument(did: string, verificationMethods: readonly EeeKeyRecord[]): void {
    const map = this.didDocs.get(did) ?? new Map<string, EeeKeyRecord>();
    for (const k of verificationMethods) {
      map.set(k.kid, { ...k });
    }
    this.didDocs.set(did, map);
  }

  public resolveJwks(issuer: string, kid: string): EeeKeyRecord | null {
    const endpoint = OfflineEeeKeyResolver.wellKnownJwksUrl(issuer);
    return this.jwksByEndpoint.get(endpoint)?.get(kid) ?? null;
  }

  public resolveDid(did: string, kid: string): EeeKeyRecord | null {
    return this.didDocs.get(did)?.get(kid) ?? null;
  }

  public resolve(issuer: string, kid: string): { endpoint: string; record: EeeKeyRecord | null } {
    if (issuer.startsWith('did:')) {
      return {
        endpoint: `${issuer}#${kid}`,
        record: this.resolveDid(issuer, kid),
      };
    }
    const endpoint = OfflineEeeKeyResolver.wellKnownJwksUrl(issuer);
    return {
      endpoint,
      record: this.resolveJwks(issuer, kid),
    };
  }
}

export interface EeeV011Envelope {
  eee_version: string;
  execution_id: string;
  idempotency_key?: string;
  supersedes_execution_id?: string;
  reason_code?: string;
  issuer: string;
  kid?: string;
  hash_alg?: string;
  profile?: EeeProfile;
  enforcer: EeeEnforcerInfo;
  enforcement_mode: EeeEnforcementMode;
  status: EeeStatus;
  p5_state: P5FinalityState;
  evidence_class: EvidenceAssuranceClass;
  started_at: number;
  ended_at: number;
  valid_after?: number;
  valid_until?: number;
  clock_skew_tolerance_ms: number;
  clock_skew_applied: boolean;
  monetary?: Record<string, string | number>;
  effect_grammar?: string;
  allowed_effects?: string[];
  actual_effects?: string[];
  authority_chain: EeeArtifactRef[];
  revocation_check: EeeRevocationCheck;
  validators: string[];
  violations: EeeViolation[];
  envelope_hash: string;
  signature?: string;
}

export interface EeeBuildInput {
  execution_id: string;
  idempotency_key?: string;
  supersedes_execution_id?: string;
  reason_code?: string;
  issuer?: string;
  kid?: string;
  hash_alg?: EeeHashAlg;
  profile?: EeeProfile;
  enforcer: EeeEnforcerInfo;
  enforcement_mode?: EeeEnforcementMode;
  status: EeeStatus;
  p5_state: P5FinalityState;
  evidence_class: EvidenceAssuranceClass;
  started_at: number;
  ended_at: number;
  valid_after?: number;
  valid_until?: number;
  clock_skew_applied?: boolean;
  monetary?: Record<string, string>;
  effect_grammar?: string;
  allowed_effects?: string[];
  actual_effects?: string[];
  authority_chain: EeeArtifactRef[];
  revocation_check?: EeeRevocationCheck;
  validators?: string[];
  violations?: EeeViolation[];
}

export interface EeeVerificationOptions {
  profile?: EeeProfile;
  implementedEffectGrammars?: readonly string[];
  keyResolver?: EeeKeyResolver;
  publicKeyHex?: string | KeyObject;
  requireSignature?: boolean;
  detachedAttestations?: readonly EeeDetachedValidatorAttestation[];
}

export interface EeeVerificationResult {
  status: EeeVerificationStatus;
  valid: boolean;
  reasons: string[];
  downgradeSignals: string[];
  hashAlgUsed: EeeHashAlg | null;
  clock_skew_applied: boolean;
  clock_skew_tolerance_ms: number;
  enforcer: EeeEnforcerInfo;
  evidence_class: EvidenceAssuranceClass;
  signatureProvesIntegrityOnly: true;
  resolvedKeyEndpoint?: string;
  keyRetentionCompliant?: boolean;
  detachedAttestationsVerified: number;
}

export interface EeeConformanceReport {
  totalCount: number;
  failClosedCount: number;
  failOpenCount: number;
  failClosedConformingCount: number;
  failClosedUnresolvedCount: number;
  failClosedInvalidCount: number;
  conformanceRate: number;
  idempotencyConflicts: string[];
  results: EeeVerificationResult[];
}

export class EeeAuthorityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EeeAuthorityError';
  }
}

/**
 * HR-008: Envelopes are records of past decisions, never authorization artifacts.
 */
export function rejectEnvelopeAsAuthority(artifact: unknown): void {
  if (artifact && typeof artifact === 'object') {
    const rec = artifact as Record<string, unknown>;
    if (
      'eee_version' in rec ||
      'envelope_hash' in rec ||
      ('authority_chain' in rec && 'enforcement_mode' in rec)
    ) {
      throw new EeeAuthorityError(
        'HR_008_ENVELOPE_NOT_AUTHORITY: Execution Evidence Envelopes are historical records and cannot be used as execution authority'
      );
    }
  }
}

/**
 * HR-002: Compute real SHA-256 or SHA-384 digest over RFC 8785 canonical bytes.
 */
export function computeEeeHash(data: unknown, hashAlg: string = 'SHA-256'): string {
  if (!EEE_HASH_ALLOWLIST.has(hashAlg)) {
    throw new RangeError(`HR_002_DISALLOWED_HASH_ALG: '${hashAlg}' is not in { SHA-256, SHA-384 }`);
  }
  const nodeAlg = hashAlg === 'SHA-384' ? 'sha384' : 'sha256';
  const bytes = canonicalBytes(data);
  return createHash(nodeAlg).update(bytes).digest('hex').toLowerCase();
}

/**
 * HR-009: Format micro-cents deterministically as a decimal USD string using SternBrocotRational.
 */
export function formatMicroCentsAsDecimalUsd(microCents: bigint): string {
  const rat = new SternBrocotRational(microCents, 1_000_000n);
  if (microCents % 10_000n === 0n) {
    return rat.toDecimalString(2);
  }
  return rat.toDecimalString(6);
}

function isValidEeeDecimalString(val: unknown): val is string {
  if (typeof val !== 'string') {
    return false;
  }
  if (!/^-?\d+(\.\d+)?$/.test(val)) {
    return false;
  }
  if (val.startsWith('-') && /^-0+(\.0+)?$/.test(val)) {
    return false;
  }
  return true;
}

/**
 * Build an EEE v0.1.1 Execution Evidence Envelope (for both allow and deny transitions).
 */
export function buildEeeEnvelope(
  input: EeeBuildInput,
  signingKey?: KeyObject | string
): EeeV011Envelope {
  const hashAlg: EeeHashAlg = input.hash_alg ?? 'SHA-256';
  if (!EEE_HASH_ALLOWLIST.has(hashAlg)) {
    throw new RangeError(`HR_002_DISALLOWED_HASH_ALG: '${hashAlg}'`);
  }
  if (!input.enforcer?.name || !input.enforcer?.version) {
    throw new RangeError('HR_003_ENFORCER_REQUIRED: enforcer.name and enforcer.version are required');
  }
  if (input.ended_at < input.started_at) {
    throw new RangeError('HR_013_CLOCK_INVERSION: ended_at cannot precede started_at');
  }

  const enforcementMode: EeeEnforcementMode = input.enforcement_mode ?? 'fail-closed';
  if (enforcementMode !== 'fail-closed' && enforcementMode !== 'fail-open') {
    throw new RangeError(`HR_007_INVALID_ENFORCEMENT_MODE: '${String(enforcementMode)}'`);
  }
  const violations: EeeViolation[] = input.violations ? [...input.violations] : [];
  if (
    enforcementMode === 'fail-open' &&
    !violations.some((v) => v.code === 'DEGRADED_ENFORCEMENT')
  ) {
    violations.push({
      code: 'DEGRADED_ENFORCEMENT',
      message: 'Enforcement operated in fail-open degraded mode (HR-007)',
    });
  }

  const monetaryChecked: Record<string, string> | undefined = input.monetary
    ? { ...input.monetary }
    : undefined;
  if (monetaryChecked) {
    for (const [k, v] of Object.entries(monetaryChecked)) {
      if (!isValidEeeDecimalString(v)) {
        throw new RangeError(
          `HR_009_MONETARY_NOT_DECIMAL_STRING: monetary.${k} must be a non-negative-zero decimal string, got ${String(v)}`
        );
      }
    }
  }

  const unsigned: Omit<EeeV011Envelope, 'envelope_hash' | 'signature'> = {
    eee_version: SUPPORTED_EEE_VERSION,
    execution_id: input.execution_id,
    ...(input.idempotency_key !== undefined ? { idempotency_key: input.idempotency_key } : {}),
    ...(input.supersedes_execution_id !== undefined
      ? { supersedes_execution_id: input.supersedes_execution_id }
      : {}),
    ...(input.reason_code !== undefined ? { reason_code: input.reason_code } : {}),
    issuer: input.issuer ?? 'https://cappo.veklom.local',
    ...(input.kid !== undefined ? { kid: input.kid } : {}),
    hash_alg: hashAlg,
    ...(input.profile !== undefined ? { profile: input.profile } : {}),
    enforcer: { ...input.enforcer },
    enforcement_mode: enforcementMode,
    status: input.status,
    p5_state: input.p5_state,
    evidence_class: input.evidence_class,
    started_at: input.started_at,
    ended_at: input.ended_at,
    ...(input.valid_after !== undefined ? { valid_after: input.valid_after } : {}),
    ...(input.valid_until !== undefined ? { valid_until: input.valid_until } : {}),
    clock_skew_tolerance_ms: EEE_CLOCK_SKEW_TOLERANCE_MS,
    clock_skew_applied: input.clock_skew_applied ?? false,
    ...(monetaryChecked !== undefined ? { monetary: monetaryChecked } : {}),
    ...(input.effect_grammar !== undefined ? { effect_grammar: input.effect_grammar } : {}),
    ...(input.allowed_effects !== undefined ? { allowed_effects: [...input.allowed_effects] } : {}),
    ...(input.actual_effects !== undefined ? { actual_effects: [...input.actual_effects] } : {}),
    authority_chain: input.authority_chain.map((a) => ({ ...a })),
    revocation_check: input.revocation_check ?? {
      method: 'crl',
      checked_at: input.started_at,
    },
    validators: input.validators ? [...input.validators] : [],
    violations,
  };

  const envelope_hash = computeEeeHash(unsigned, hashAlg);
  const envelope: EeeV011Envelope = {
    ...unsigned,
    envelope_hash,
  };

  if (signingKey) {
    envelope.signature = signCanonical(
      { eee_version: envelope.eee_version, envelope_hash },
      signingKey
    );
  }

  return envelope;
}

/**
 * 12-Step Offline EEE v0.1.1 Envelope Verifier (HR-001 through HR-013 + E0..E3 non-promotion).
 */
export function verifyEeeEnvelope(
  envelope: EeeV011Envelope,
  options: EeeVerificationOptions = {}
): EeeVerificationResult {
  const reasons: string[] = [];
  const downgradeSignals: string[] = [];
  let clockSkewApplied = Boolean(envelope.clock_skew_applied);
  const toleranceMs = EEE_CLOCK_SKEW_TOLERANCE_MS;
  let resolvedKeyEndpoint: string | undefined;
  let keyRetentionCompliant: boolean | undefined;
  let detachedVerifiedCount = 0;

  const baseEnforcer: EeeEnforcerInfo = envelope.enforcer ?? { name: '', version: '' };

  // Step 1: HR-010 Version compatibility check (UNSUPPORTED_VERSION is distinct from INVALID)
  if (envelope.eee_version !== SUPPORTED_EEE_VERSION) {
    return {
      status: 'UNSUPPORTED_VERSION',
      valid: false,
      reasons: ['UNSUPPORTED_VERSION'],
      downgradeSignals,
      hashAlgUsed: null,
      clock_skew_applied: clockSkewApplied,
      clock_skew_tolerance_ms: toleranceMs,
      enforcer: baseEnforcer,
      evidence_class: envelope.evidence_class ?? 'E0',
      signatureProvesIntegrityOnly: true,
      detachedAttestationsVerified: 0,
    };
  }

  // Step 2: HR-002 Verifier-enforced hash allowlist { SHA-256, SHA-384 }
  const declaredAlg = envelope.hash_alg ?? 'SHA-256';
  if (!EEE_HASH_ALLOWLIST.has(declaredAlg)) {
    reasons.push('DISALLOWED_HASH_ALG');
  }
  const hashAlgUsed: EeeHashAlg | null = EEE_HASH_ALLOWLIST.has(declaredAlg)
    ? (declaredAlg as EeeHashAlg)
    : null;

  // Step 3: HR-003 Enforcer software provenance
  if (!envelope.enforcer || !envelope.enforcer.name || !envelope.enforcer.version) {
    reasons.push('MISSING_ENFORCER_PROVENANCE');
  } else if (options.profile === 'EEE-Full' && !envelope.enforcer.build_hash) {
    reasons.push('MISSING_BUILD_HASH');
  }

  // Step 4: HR-009 Deterministic monetary strings (numbers & -0/-0.00 strictly rejected)
  if (envelope.monetary !== undefined) {
    if (typeof envelope.monetary !== 'object' || envelope.monetary === null || Array.isArray(envelope.monetary)) {
      reasons.push('MONETARY_NOT_DECIMAL_STRING');
    } else {
      for (const [k, v] of Object.entries(envelope.monetary)) {
        if (!isValidEeeDecimalString(v)) {
          reasons.push(`MONETARY_NOT_DECIMAL_STRING:${k}`);
        }
      }
    }
  }

  // Step 5: HR-013 Timestamps & 250 ms clock-skew containment
  if (
    !Number.isFinite(envelope.started_at) ||
    !Number.isFinite(envelope.ended_at) ||
    envelope.ended_at < envelope.started_at
  ) {
    reasons.push('CLOCK_INVERSION_ENDED_BEFORE_STARTED');
  } else if (envelope.valid_after !== undefined && envelope.valid_until !== undefined) {
    const strictOk =
      envelope.started_at >= envelope.valid_after && envelope.ended_at <= envelope.valid_until;
    const skewOk =
      envelope.started_at >= envelope.valid_after - toleranceMs &&
      envelope.ended_at <= envelope.valid_until + toleranceMs;
    if (!skewOk) {
      reasons.push('TIMESTAMP_CONTAINMENT_VIOLATION');
    } else if (!strictOk) {
      clockSkewApplied = true;
    }
  }

  // Step 6: HR-001 & HR-002 Canonical envelope_hash integrity (independent of post-issuance attestations)
  if (hashAlgUsed) {
    const unsignedCopy: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(envelope)) {
      if (k !== 'envelope_hash' && k !== 'signature' && v !== undefined) {
        unsignedCopy[k] = v;
      }
    }
    const expectedHash = computeEeeHash(unsignedCopy, hashAlgUsed);
    if (expectedHash !== envelope.envelope_hash) {
      reasons.push('ENVELOPE_HASH_MISMATCH');
    }
  }

  // Step 7: HR-005 Key discovery (HTTPS JWKS /.well-known/eee-keys + DID verificationMethod) & Signature
  let resolvedPubKey: string | KeyObject | undefined = options.publicKeyHex;
  if (options.keyResolver && envelope.kid) {
    const resolved = options.keyResolver.resolve(envelope.issuer, envelope.kid);
    resolvedKeyEndpoint = resolved.endpoint;
    if (resolved.record) {
      resolvedPubKey = resolved.record.publicKeyHex;
      if (resolved.record.retentionDays !== undefined) {
        keyRetentionCompliant =
          resolved.record.retentionDays >= EEE_RECOMMENDED_KEY_RETENTION_DAYS;
        if (!keyRetentionCompliant) {
          downgradeSignals.push('KEY_RETENTION_BELOW_400_DAYS');
        }
      }
    }
  }

  if (options.requireSignature && !envelope.signature) {
    reasons.push('MISSING_ENVELOPE_SIGNATURE');
  }
  if (envelope.signature) {
    if (!resolvedPubKey) {
      reasons.push('ISSUER_KEY_UNRESOLVED');
    } else {
      const sigOk = verifyCanonical(
        { eee_version: envelope.eee_version, envelope_hash: envelope.envelope_hash },
        envelope.signature,
        resolvedPubKey
      );
      if (!sigOk) {
        reasons.push('SIGNATURE_INVALID');
      }
    }
  }

  // Step 8: HR-001 Detached validator attestations verification
  if (options.detachedAttestations && options.detachedAttestations.length > 0) {
    for (const att of options.detachedAttestations) {
      if (att.attests !== envelope.envelope_hash) {
        reasons.push('DETACHED_ATTESTATION_HASH_MISMATCH');
        continue;
      }
      let attPubKey: string | undefined;
      if (options.keyResolver && att.issuer && att.kid) {
        attPubKey = options.keyResolver.resolve(att.issuer, att.kid).record?.publicKeyHex;
      }
      if (!attPubKey) {
        reasons.push('DETACHED_ATTESTATION_KEY_UNRESOLVED');
        continue;
      }
      const attOk = verifyCanonical(
        { attests: att.attests, validator: att.validator, attestation: att.attestation },
        att.signature,
        attPubKey
      );
      if (!attOk) {
        reasons.push('DETACHED_ATTESTATION_SIGNATURE_INVALID');
      } else {
        detachedVerifiedCount++;
      }
    }
  }

  // Step 9: HR-006 Revocation check policy
  if (!envelope.revocation_check) {
    reasons.push('MISSING_REVOCATION_CHECK');
  } else if (envelope.revocation_check.method === 'none') {
    const allNonRevocableOrExpired =
      Array.isArray(envelope.authority_chain) &&
      envelope.authority_chain.every(
        (art) =>
          art.revocable === false ||
          art.expired === true ||
          (art.expires_at !== undefined && art.expires_at <= envelope.started_at)
      );
    if (!allNonRevocableOrExpired) {
      reasons.push('REVOCATION_REQUIRED');
    } else {
      downgradeSignals.push('REVOCATION_NOT_CHECKED');
    }
  }

  // Step 10: HR-007 Enforcement mode validation & violation discipline
  if (envelope.enforcement_mode !== 'fail-closed' && envelope.enforcement_mode !== 'fail-open') {
    reasons.push('INVALID_ENFORCEMENT_MODE');
  } else if (envelope.enforcement_mode === 'fail-open') {
    const hasDegraded =
      Array.isArray(envelope.violations) &&
      envelope.violations.some((v) => v.code === 'DEGRADED_ENFORCEMENT');
    if (!hasDegraded) {
      reasons.push('DEGRADED_ENFORCEMENT_MISSING_VIOLATION');
    }
  }

  // Step 11: HR-011 Idempotent suppression & supersedes_execution_id rule
  if (envelope.supersedes_execution_id !== undefined) {
    const validSuppression =
      envelope.reason_code === 'IDEMPOTENT_SUPPRESSION' &&
      Array.isArray(envelope.violations) &&
      envelope.violations.length === 0 &&
      envelope.status !== 'completed';
    if (!validSuppression) {
      reasons.push('IDEMPOTENT_SUPPRESSION_INVALID');
    }
  }

  // Step 12: HR-004 Effect declaration grammar & subset checking
  let unresolvedEffectRefs = false;
  if (envelope.actual_effects !== undefined || envelope.allowed_effects !== undefined) {
    const implemented = new Set(options.implementedEffectGrammars ?? ['veklom:v1']);
    if (!envelope.effect_grammar || !implemented.has(envelope.effect_grammar)) {
      unresolvedEffectRefs = true;
      reasons.push('EFFECT_GRAMMAR_UNKNOWN');
      downgradeSignals.push('UNRESOLVED_EFFECT_GRAMMAR');
    } else {
      const allowed = new Set(envelope.allowed_effects ?? []);
      const actual = envelope.actual_effects ?? [];
      for (const eff of actual) {
        if (!allowed.has(eff)) {
          reasons.push(`EFFECT_SUBSET_VIOLATION:${eff}`);
        }
      }
    }
  }

  // Note: Signature proves integrity and attribution ONLY; it never promotes E0 -> E3.
  const hardFailureReasons = reasons.filter((r) => r !== 'EFFECT_GRAMMAR_UNKNOWN');
  let status: EeeVerificationStatus = 'VALID';
  if (hardFailureReasons.length > 0) {
    status = 'INVALID';
  } else if (unresolvedEffectRefs) {
    status = 'VALID_WITH_UNRESOLVED_REFS';
  }

  return {
    status,
    valid: status === 'VALID' || status === 'VALID_WITH_UNRESOLVED_REFS',
    reasons,
    downgradeSignals,
    hashAlgUsed,
    clock_skew_applied: clockSkewApplied,
    clock_skew_tolerance_ms: toleranceMs,
    enforcer: baseEnforcer,
    evidence_class: envelope.evidence_class ?? 'E0',
    signatureProvesIntegrityOnly: true,
    ...(resolvedKeyEndpoint !== undefined ? { resolvedKeyEndpoint } : {}),
    ...(keyRetentionCompliant !== undefined ? { keyRetentionCompliant } : {}),
    detachedAttestationsVerified: detachedVerifiedCount,
  };
}

/**
 * HR-007 & HR-011: Aggregate verification & conformance exclusively over fail-closed envelopes,
 * reporting fail-closed vs fail-open distribution and duplicate completed idempotency_key violations.
 */
export function aggregateEeeConformance(
  envelopes: readonly EeeV011Envelope[],
  options: EeeVerificationOptions = {}
): EeeConformanceReport {
  const results = envelopes.map((env) => verifyEeeEnvelope(env, options));

  const completedKeys = new Map<string, string>();
  const idempotencyConflicts: string[] = [];
  for (const env of envelopes) {
    if (env.idempotency_key && env.status === 'completed') {
      const prev = completedKeys.get(env.idempotency_key);
      if (prev && prev !== env.execution_id) {
        idempotencyConflicts.push(env.idempotency_key);
      } else {
        completedKeys.set(env.idempotency_key, env.execution_id);
      }
    }
  }

  let failClosedCount = 0;
  let failOpenCount = 0;
  let failClosedConformingCount = 0;
  let failClosedUnresolvedCount = 0;
  let failClosedInvalidCount = 0;

  for (let i = 0; i < envelopes.length; i++) {
    const env = envelopes[i];
    const res = results[i];
    const hasIdemConflict =
      env.idempotency_key !== undefined &&
      env.status === 'completed' &&
      idempotencyConflicts.includes(env.idempotency_key);

    if (env.enforcement_mode === 'fail-closed') {
      failClosedCount++;
      if (hasIdemConflict || res.status === 'INVALID' || res.status === 'UNSUPPORTED_VERSION') {
        failClosedInvalidCount++;
      } else if (res.status === 'VALID_WITH_UNRESOLVED_REFS') {
        failClosedUnresolvedCount++;
      } else {
        failClosedConformingCount++;
      }
    } else {
      failOpenCount++;
    }
  }

  const conformanceRate =
    failClosedCount > 0 ? failClosedConformingCount / failClosedCount : 0;

  return {
    totalCount: envelopes.length,
    failClosedCount,
    failOpenCount,
    failClosedConformingCount,
    failClosedUnresolvedCount,
    failClosedInvalidCount,
    conformanceRate,
    idempotencyConflicts: Array.from(new Set(idempotencyConflicts)),
    results,
  };
}
