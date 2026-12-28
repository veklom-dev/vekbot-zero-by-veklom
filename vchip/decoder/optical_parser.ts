/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * VCHIP: Optical Vision Parser & Decoder
 * Extracts and validates 120-byte cryptographic capability permit from 17x17 grid.
 * Enforces Core 5: Physical Bit Tampering Parity Checks.
 */

import { OpticalPermit120B } from '../encoder/matrix_17x17.ts';

export class OpticalIntegrityError extends Error {
  constructor(message: string) {
    super(`STATE_INTEGRITY_VIOLATION_PARITY_FAILED: ${message}`);
    this.name = 'OpticalIntegrityError';
  }
}

export function decodeMatrix17x17(grid: number[][]): {
  permit: OpticalPermit120B;
  rawBytes: Uint8Array;
  isValidParity: boolean;
} {
  if (grid.length !== 17 || grid.some((r) => r.length !== 17)) {
    throw new OpticalIntegrityError('Invalid matrix dimensions: expected 17x17');
  }

  // Extract symbols from non-function cells in serpentine order
  const symbols: number[] = [];
  for (let r = 16; r >= 1; r--) {
    for (let c = 16; c >= 1; c--) {
      // Skip finder (7x7 top left)
      if (r < 7 && c < 7) continue;
      // Skip timing tracks
      if (r === 0 || c === 0) continue;

      symbols.push(grid[r][c]);
    }
  }

  if (symbols.length < 208) {
    throw new OpticalIntegrityError('Incomplete optical matrix pattern');
  }

  // Extract payload symbols (160 symbols) and parity symbols (48 symbols)
  const payloadSymbols = symbols.slice(0, 160);
  const paritySymbols = symbols.slice(160, 208);

  // Validate parity (Core 5 check)
  let expectedParity = 0;
  for (const sym of payloadSymbols) {
    expectedParity = (expectedParity + sym) & 0x3f;
  }
  for (let i = 0; i < paritySymbols.length; i++) {
    expectedParity = (expectedParity * 37 + 13) & 0x3f;
    if (paritySymbols[i] !== expectedParity) {
      throw new OpticalIntegrityError(`Optical module bit corruption at parity index ${i}`);
    }
  }

  // Reconstruct 120 bytes from 160 6-bit symbols
  const rawBytes = new Uint8Array(120);
  let bitBuffer = 0;
  let bitCount = 0;
  let byteIdx = 0;

  for (let i = 0; i < 160; i++) {
    bitBuffer = (bitBuffer << 6) | (payloadSymbols[i] & 0x3f);
    bitCount += 6;
    if (bitCount >= 8 && byteIdx < 120) {
      bitCount -= 8;
      rawBytes[byteIdx++] = (bitBuffer >> bitCount) & 0xff;
    }
  }

  const permit: OpticalPermit120B = {
    nonce16B: rawBytes.slice(0, 16),
    scopeExpiry8B: rawBytes.slice(16, 24),
    digest32B: rawBytes.slice(24, 56),
    signature64B: rawBytes.slice(56, 120),
  };

  return {
    permit,
    rawBytes,
    isValidParity: true,
  };
}
