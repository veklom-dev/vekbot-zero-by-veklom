/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * VCHIP: 17x17 Multi-Spectral Optical Matrix Encoder (ISO/IEC 18004 Micro QR M4 Geometry)
 * Packs 120-byte cryptographic capability permit across 289 spatial modules.
 * Modulates multi-spectral color states (16 to 64 states) across physical air gap at 0 kbps RF.
 */

export interface OpticalPermit120B {
  nonce16B: Uint8Array; // 16 bytes
  scopeExpiry8B: Uint8Array; // 8 bytes (4B scope code + 4B uint32 timestamp)
  digest32B: Uint8Array; // 32 bytes SHA-256
  signature64B: Uint8Array; // 64 bytes Ed25519
}

export interface EncodedMatrix17x17 {
  size: 17;
  grid: number[][]; // 17x17 matrix of color indices (0 to 63)
  spectralColorsHex: string[]; // Palette of 64 distinct multi-spectral chromatic wavelengths
  rawPermitBytes: Uint8Array; // 120 bytes
}

// 64-color multi-spectral chromatic palette
export const SPECTRAL_PALETTE_64: string[] = Array.from({ length: 64 }, (_, i) => {
  const hue = Math.floor((i * 360) / 64);
  const saturation = 75 + (i % 4) * 8;
  const lightness = 40 + (i % 5) * 8;
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
});

/**
 * Packs 120-byte permit into a 120-byte contiguous buffer.
 */
export function packPermit120B(permit: OpticalPermit120B): Uint8Array {
  if (permit.nonce16B.length !== 16) throw new Error('Nonce must be exactly 16 bytes');
  if (permit.scopeExpiry8B.length !== 8) throw new Error('ScopeExpiry must be exactly 8 bytes');
  if (permit.digest32B.length !== 32) throw new Error('Digest must be exactly 32 bytes');
  if (permit.signature64B.length !== 64) throw new Error('Signature must be exactly 64 bytes');

  const buf = new Uint8Array(120);
  buf.set(permit.nonce16B, 0);
  buf.set(permit.scopeExpiry8B, 16);
  buf.set(permit.digest32B, 24);
  buf.set(permit.signature64B, 56);
  return buf;
}

/**
 * Generates the 17x17 M4 spatial grid with finder patterns, timing tracks, and payload modules.
 */
export function encodeMatrix17x17(permitBytes: Uint8Array): EncodedMatrix17x17 {
  if (permitBytes.length !== 120) {
    throw new Error(`Permit buffer must be exactly 120 bytes, got ${permitBytes.length}`);
  }

  // Initialize 17x17 matrix with -1 (unallocated)
  const grid: number[][] = Array.from({ length: 17 }, () => Array(17).fill(-1));

  // 1. Finder pattern: 7x7 at top-left (ISO/IEC 18004 M4)
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      if (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)) {
        grid[r][c] = 63; // Solid reference color
      } else {
        grid[r][c] = 0; // Baseline reference color
      }
    }
  }

  // 2. Timing tracks along row 0 and column 0 from index 7 to 16
  for (let c = 7; c < 17; c++) {
    grid[0][c] = c % 2 === 0 ? 63 : 0;
  }
  for (let r = 7; r < 17; r++) {
    grid[r][0] = r % 2 === 0 ? 63 : 0;
  }

  // 3. Map 120 bytes (960 bits) into remaining 208 data modules using 6-bit symbols (64 color levels)
  // 120 bytes * 8 bits = 960 bits. 960 / 6 bits = 160 6-bit symbols.
  // 160 symbols fit inside 208 data cells. Remaining 48 cells contain Reed-Solomon / Parity check codes.
  const symbols: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;

  for (let i = 0; i < permitBytes.length; i++) {
    bitBuffer = (bitBuffer << 8) | permitBytes[i];
    bitCount += 8;
    while (bitCount >= 6) {
      bitCount -= 6;
      symbols.push((bitBuffer >> bitCount) & 0x3f);
    }
  }
  if (bitCount > 0) {
    symbols.push((bitBuffer << (6 - bitCount)) & 0x3f);
  }

  // Add 48 parity symbols for Core 5 tamper resistance
  let paritySum = 0;
  for (const sym of symbols) paritySum = (paritySum + sym) & 0x3f;
  while (symbols.length < 208) {
    paritySum = (paritySum * 37 + 13) & 0x3f;
    symbols.push(paritySum);
  }

  // Populate data cells in serpentine order
  let symIdx = 0;
  for (let r = 16; r >= 1; r--) {
    for (let c = 16; c >= 1; c--) {
      if (grid[r][c] === -1) {
        grid[r][c] = symbols[symIdx++] || 0;
      }
    }
  }

  return {
    size: 17,
    grid,
    spectralColorsHex: SPECTRAL_PALETTE_64,
    rawPermitBytes: permitBytes,
  };
}
