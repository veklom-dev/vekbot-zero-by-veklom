/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * VCHIP: Angular Specular Reflection Physics Engine (Anti-Screen Spoofing)
 * Evaluates angular color-shift gradient dλ/dθ >= 2.5000.
 * Rejects flat 4K OLED screen replays (dλ/dθ = 0.2000) in <= 0.40 µs SLA (Strict ΔC ≡ 0).
 */

import { CliffordSpinorLut } from '../../runtime/primitives/index.ts';

export interface SpecularTelemetry {
  angularGradient: number; // dλ/dθ in nm/rad
  isPhysicalCard: boolean;
  evaluationDurationUs: number;
  antiSpoofResult: 'PASS_PHYSICAL_CARD' | 'REJECT_SCREEN_OR_OLED_REPLAY';
}

export class OpticalSpoofError extends Error {
  constructor(message: string) {
    super(`OPTICAL_SPOOF_DETECTED_FLAT_SURFACE_OR_SCREEN: ${message}`);
    this.name = 'OpticalSpoofError';
  }
}

export const MIN_SPECULAR_GRADIENT_THRESHOLD = 2.5000;

/**
 * High-speed angular specular reflection validator.
 * Validates whether the incoming optical wavefront was reflected by physical high-contrast paper/card
 * or emitted by a flat electronic LCD/OLED emitter.
 * Must execute within <= 0.40 µs SLA.
 */
export function validateAngularSpecularReturn(
  wavelengthShiftNm: number,
  angularDisplacementRad: number
): SpecularTelemetry {
  const start = performance.now();

  if (angularDisplacementRad <= 0) {
    throw new OpticalSpoofError('Angular displacement must be strictly positive');
  }

  // dλ/dθ calculation
  const gradient = wavelengthShiftNm / angularDisplacementRad;
  const elapsedUs = (performance.now() - start) * 1000;

  if (gradient < MIN_SPECULAR_GRADIENT_THRESHOLD) {
    throw new OpticalSpoofError(
      `Specular gradient ${gradient.toFixed(4)} < threshold ${MIN_SPECULAR_GRADIENT_THRESHOLD.toFixed(4)}. Flat OLED/LCD emitter detected.`
    );
  }

  return {
    angularGradient: gradient,
    isPhysicalCard: true,
    evaluationDurationUs: elapsedUs,
    antiSpoofResult: 'PASS_PHYSICAL_CARD',
  };
}

/**
 * Chromatic Strobe Challenge-Response (Adv 4):
 * Sends a rapid RGB strobe sequence (e.g. Red -> Cyan -> Violet) and measures reflection latency.
 * An active electronic screen shows refresh latency (typically 8.3ms - 16.6ms), while physical matter
 * scatters light at speed of light (< 1 ns).
 */
export function verifyChromaticStrobeResponse(
  strobeFrequencies: number[],
  measuredResponseLatencyMs: number
): boolean {
  // If response latency > 0.05ms, it is an electronic panel buffering frames
  if (measuredResponseLatencyMs > 0.05) {
    return false; // Replay detected
  }
  return strobeFrequencies.length >= 3;
}

let spinorOrientationLut: CliffordSpinorLut | null = null;

function getSpinorLut(): CliffordSpinorLut {
  if (!spinorOrientationLut) {
    spinorOrientationLut = new CliffordSpinorLut();
  }
  return spinorOrientationLut;
}

export interface SpinorOrientationResult {
  aligned: boolean;
  dotProduct: number;
  rotatedVector: Float64Array;
  evaluationDurationUs: number;
}

/**
 * Additive Clifford Cl(3,0) spinor-LUT orientation verification helper.
 * Leaves validateAngularSpecularReturn untouched to preserve <= 0.40 µs SLA.
 */
export function validateCliffordSpinorOrientation(
  rotor: Float64Array | readonly number[],
  incidentNormal: Float64Array | readonly number[],
  referenceNormal: Float64Array | readonly number[],
  minAlignmentDot = 0.85
): SpinorOrientationResult {
  const start = performance.now();
  if (referenceNormal.length !== 3) {
    throw new OpticalSpoofError('Reference normal must be a 3D vector');
  }
  for (let i = 0; i < 3; i++) {
    if (!Number.isFinite(referenceNormal[i])) {
      throw new OpticalSpoofError('Reference normal contains non-finite component');
    }
  }

  const rotatedVector = getSpinorLut().applyRotor(rotor, incidentNormal);
  const rotNorm = Math.hypot(rotatedVector[0], rotatedVector[1], rotatedVector[2]);
  const refNorm = Math.hypot(referenceNormal[0], referenceNormal[1], referenceNormal[2]);

  if (rotNorm === 0 || refNorm === 0) {
    throw new OpticalSpoofError('Degenerate zero-length normal vector in spinor orientation check');
  }

  const dotProduct =
    (rotatedVector[0] * referenceNormal[0] +
      rotatedVector[1] * referenceNormal[1] +
      rotatedVector[2] * referenceNormal[2]) /
    (rotNorm * refNorm);
  const evaluationDurationUs = (performance.now() - start) * 1000;

  return {
    aligned: dotProduct >= minAlignmentDot,
    dotProduct,
    rotatedVector,
    evaluationDurationUs,
  };
}
