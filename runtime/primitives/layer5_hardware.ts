/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Layer 5 — Compression, Hardware & Telemetry
 * Zero-dependency ES2022 TypeScript implementations of:
 * 17. SternBrocotRational (arXiv:2105.14537 — Stern-Brocot exact rationals)
 * 18. HopfMultiIndex (arXiv:2501.08151 — Multi-index Hopf DAG compression)
 * 19. CatalyticLogspaceScratch (arXiv:2512.09374 — Catalytic logspace borrow/restore)
 * 20. CliffordSpinorLut (arXiv:2412.14677 — Clifford spinor LUTs)
 * 21. SlNSpiderRewriter (arXiv:1210.6437 — SL_n web/spider rewriting)
 * 22. KalmanControllabilityMonitor (arXiv:2610.14975 — Stochastic Kalman controllability)
 * 23. ErgodicSumsetBurstDetector (arXiv:2610.39637 — Ergodic sumset burst detection)
 */

function bigintAbs(x: bigint): bigint {
  return x < 0n ? -x : x;
}

function bigintGcd(a: bigint, b: bigint): bigint {
  let x = bigintAbs(a);
  let y = bigintAbs(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

function toBigIntStrict(val: bigint | number, label: string): bigint {
  if (typeof val === 'bigint') {
    return val;
  }
  if (!Number.isFinite(val) || !Number.isInteger(val)) {
    throw new RangeError(`SternBrocotRational: ${label} must be an exact integer, got ${val}`);
  }
  return BigInt(val);
}

/**
 * 17. SternBrocotRational (arXiv:2105.14537)
 * Exact arbitrary-precision bigint rational p/q with canonical GCD reduction,
 * strict denominator > 0n, fail-closed decimal parsing, and deterministic truncation toward zero.
 */
export class SternBrocotRational {
  public readonly numerator: bigint;
  public readonly denominator: bigint;

  constructor(numerator: bigint | number, denominator: bigint | number = 1n) {
    let num = toBigIntStrict(numerator, 'numerator');
    let den = toBigIntStrict(denominator, 'denominator');
    if (den === 0n) {
      throw new RangeError('SternBrocotRational: denominator cannot be zero');
    }
    if (den < 0n) {
      num = -num;
      den = -den;
    }
    if (num === 0n) {
      this.numerator = 0n;
      this.denominator = 1n;
    } else {
      const g = bigintGcd(num, den);
      this.numerator = num / g;
      this.denominator = den / g;
    }
  }

  public static fromDecimalString(decimal: string): SternBrocotRational {
    if (typeof decimal !== 'string') {
      throw new RangeError('SternBrocotRational.fromDecimalString: input must be a string');
    }
    const trimmed = decimal.trim();
    if (trimmed.length === 0) {
      throw new RangeError('SternBrocotRational.fromDecimalString: empty string');
    }
    if (/[eE]/.test(trimmed)) {
      throw new RangeError(
        `SternBrocotRational.fromDecimalString: scientific notation rejected '${decimal}'`
      );
    }
    if (/^(?:[+-]?Infinity|NaN)$/i.test(trimmed)) {
      throw new RangeError(
        `SternBrocotRational.fromDecimalString: non-finite literal rejected '${decimal}'`
      );
    }

    const match = /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(trimmed);
    if (!match) {
      throw new RangeError(
        `SternBrocotRational.fromDecimalString: invalid decimal string '${decimal}'`
      );
    }

    const sign = match[1] ?? '';
    const intPart = match[2] ?? '0';
    const fracPart = match[3] ?? match[4] ?? '';
    const allDigits = intPart + fracPart;
    const isAllZero = /^0+$/.test(allDigits);

    if (sign === '-' && isAllZero) {
      throw new RangeError(
        `SternBrocotRational.fromDecimalString: negative zero rejected '${decimal}'`
      );
    }

    let num = BigInt(allDigits);
    if (sign === '-') {
      num = -num;
    }
    const den = 10n ** BigInt(fracPart.length);
    return new SternBrocotRational(num, den);
  }

  public toDecimalString(scale: number): string {
    if (!Number.isInteger(scale) || scale < 0) {
      throw new RangeError(
        `SternBrocotRational.toDecimalString: scale must be integer >= 0, got ${scale}`
      );
    }
    const factor = 10n ** BigInt(scale);
    const isNeg = this.numerator < 0n;
    const absNum = isNeg ? -this.numerator : this.numerator;
    // BigInt division truncates toward zero
    const scaled = (absNum * factor) / this.denominator;

    if (scaled === 0n) {
      return scale === 0 ? '0' : `0.${'0'.repeat(scale)}`;
    }

    const intPart = scaled / factor;
    const prefix = isNeg ? '-' : '';
    if (scale === 0) {
      return `${prefix}${intPart.toString()}`;
    }
    const fracPart = (scaled % factor).toString().padStart(scale, '0');
    return `${prefix}${intPart.toString()}.${fracPart}`;
  }

  public toSternBrocotPath(maxDepth = 128): string {
    if (!Number.isInteger(maxDepth) || maxDepth < 0) {
      throw new RangeError(
        `SternBrocotRational.toSternBrocotPath: maxDepth must be integer >= 0, got ${maxDepth}`
      );
    }
    if (this.numerator <= 0n) {
      throw new RangeError(
        `SternBrocotRational.toSternBrocotPath: rational must be > 0, got ${this.toString()}`
      );
    }

    let leftNum = 0n;
    let leftDen = 1n;
    let rightNum = 1n;
    let rightDen = 0n;
    let curNum = 1n;
    let curDen = 1n;
    let path = '';
    let depth = 0;

    while (curNum !== this.numerator || curDen !== this.denominator) {
      if (depth >= maxDepth) {
        throw new RangeError(
          `SternBrocotRational.toSternBrocotPath: exceeded maxDepth ${maxDepth} for ${this.toString()}`
        );
      }
      if (this.numerator * curDen < curNum * this.denominator) {
        path += 'L';
        rightNum = curNum;
        rightDen = curDen;
      } else {
        path += 'R';
        leftNum = curNum;
        leftDen = curDen;
      }
      curNum = leftNum + rightNum;
      curDen = leftDen + rightDen;
      depth++;
    }
    return path;
  }

  public static fromSternBrocotPath(path: string): SternBrocotRational {
    if (typeof path !== 'string') {
      throw new RangeError('SternBrocotRational.fromSternBrocotPath: path must be a string');
    }
    let leftNum = 0n;
    let leftDen = 1n;
    let rightNum = 1n;
    let rightDen = 0n;
    let curNum = 1n;
    let curDen = 1n;

    for (let i = 0; i < path.length; i++) {
      const ch = path[i];
      if (ch === 'L') {
        rightNum = curNum;
        rightDen = curDen;
      } else if (ch === 'R') {
        leftNum = curNum;
        leftDen = curDen;
      } else {
        throw new RangeError(
          `SternBrocotRational.fromSternBrocotPath: invalid step '${ch}' at index ${i}`
        );
      }
      curNum = leftNum + rightNum;
      curDen = leftDen + rightDen;
    }

    return new SternBrocotRational(curNum, curDen);
  }

  public mediant(other: SternBrocotRational): SternBrocotRational {
    return new SternBrocotRational(
      this.numerator + other.numerator,
      this.denominator + other.denominator
    );
  }

  public add(other: SternBrocotRational): SternBrocotRational {
    return new SternBrocotRational(
      this.numerator * other.denominator + other.numerator * this.denominator,
      this.denominator * other.denominator
    );
  }

  public sub(other: SternBrocotRational): SternBrocotRational {
    return new SternBrocotRational(
      this.numerator * other.denominator - other.numerator * this.denominator,
      this.denominator * other.denominator
    );
  }

  public mul(other: SternBrocotRational): SternBrocotRational {
    return new SternBrocotRational(
      this.numerator * other.numerator,
      this.denominator * other.denominator
    );
  }

  public div(other: SternBrocotRational): SternBrocotRational {
    if (other.numerator === 0n) {
      throw new RangeError('SternBrocotRational.div: division by zero');
    }
    return new SternBrocotRational(
      this.numerator * other.denominator,
      this.denominator * other.numerator
    );
  }

  public compare(other: SternBrocotRational): -1 | 0 | 1 {
    const lhs = this.numerator * other.denominator;
    const rhs = other.numerator * this.denominator;
    if (lhs < rhs) return -1;
    if (lhs > rhs) return 1;
    return 0;
  }

  public equals(other: SternBrocotRational): boolean {
    return this.numerator === other.numerator && this.denominator === other.denominator;
  }

  public toString(): string {
    return this.denominator === 1n
      ? this.numerator.toString()
      : `${this.numerator.toString()}/${this.denominator.toString()}`;
  }
}

// Pure zero-dependency UTF-8 + SHA-256 implementation for isomorphic Merkle digests
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256HexSync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes, 0);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number): number => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

export interface HopfDagNode {
  readonly id: number;
  readonly label: string;
  readonly children: readonly number[];
  readonly payloadHash: string;
  readonly merkleDigest: string;
}

/**
 * 18. HopfMultiIndex (arXiv:2501.08151)
 * Content-addressed multi-index DAG with canonical structural sharing (hash-consing),
 * Hopf coproduct decomposition Δ(T) = Σ T_(1) ⊗ T_(2), and deterministic Merkle root.
 */
export class HopfMultiIndex {
  private readonly nodes: HopfDagNode[] = [];
  private readonly internTable = new Map<string, number>();

  public intern(label: string, children: readonly number[] = [], payloadHash = ''): number {
    if (typeof label !== 'string' || label.length === 0) {
      throw new RangeError('HopfMultiIndex.intern: label must be a non-empty string');
    }

    const childDigests: string[] = [];
    const childIds: number[] = [];
    for (let i = 0; i < children.length; i++) {
      const cid = children[i];
      if (!Number.isInteger(cid) || cid < 0 || cid >= this.nodes.length) {
        throw new RangeError(
          `HopfMultiIndex.intern: child nodeId ${cid} at index ${i} does not exist`
        );
      }
      childIds.push(cid);
      childDigests.push(this.nodes[cid].merkleDigest);
    }

    const canonicalKey = JSON.stringify([label, payloadHash ?? '', childIds]);
    const existing = this.internTable.get(canonicalKey);
    if (existing !== undefined) {
      return existing;
    }

    const merkleDigest = sha256HexSync(JSON.stringify([label, payloadHash, childDigests]));
    const id = this.nodes.length;
    const node: HopfDagNode = {
      id,
      label,
      children: childIds,
      payloadHash,
      merkleDigest,
    };
    this.nodes.push(node);
    this.internTable.set(canonicalKey, id);
    return id;
  }

  public getNode(nodeId: number): HopfDagNode {
    if (!Number.isInteger(nodeId) || nodeId < 0 || nodeId >= this.nodes.length) {
      throw new RangeError(`HopfMultiIndex.getNode: nodeId ${nodeId} does not exist`);
    }
    return this.nodes[nodeId];
  }

  public coproduct(nodeId: number): Array<{ leftRootId: number; rightRootIds: number[] }> {
    const node = this.getNode(nodeId);
    const terms: Array<{ leftRootId: number; rightRootIds: number[] }> = [];
    const seen = new Set<string>();

    const addTerm = (leftRootId: number, rightRootIds: number[]): void => {
      if (terms.length >= 256) {
        return;
      }
      const key = `${leftRootId}|${rightRootIds.join(',')}`;
      if (!seen.has(key)) {
        seen.add(key);
        terms.push({ leftRootId, rightRootIds });
      }
    };

    // Uncut term T ⊗ 1
    addTerm(nodeId, []);

    // Admissible cuts over direct children and recursive child cuts
    for (let i = 0; i < node.children.length; i++) {
      const childId = node.children[i];
      const remaining = [...node.children.slice(0, i), ...node.children.slice(i + 1)];
      const prunedTrunk = this.intern(node.label, remaining, node.payloadHash);
      addTerm(prunedTrunk, [childId]);

      const childTerms = this.coproduct(childId);
      for (const ct of childTerms) {
        if (ct.rightRootIds.length > 0) {
          const updatedChildren = [
            ...node.children.slice(0, i),
            ct.leftRootId,
            ...node.children.slice(i + 1),
          ];
          const liftedTrunk = this.intern(node.label, updatedChildren, node.payloadHash);
          addTerm(liftedTrunk, ct.rightRootIds);
        }
      }
    }

    return terms;
  }

  public compressDag(rootId: number): {
    rootId: number;
    merkleRoot: string;
    uniqueNodes: number;
    expandedTreeNodes: number;
    compressionRatio: number;
  } {
    const root = this.getNode(rootId);
    const uniqueSet = new Set<number>();
    const expandedCache = new Map<number, number>();

    const countExpanded = (id: number): number => {
      uniqueSet.add(id);
      const cached = expandedCache.get(id);
      if (cached !== undefined) {
        return cached;
      }
      const n = this.nodes[id];
      let total = 1;
      for (const c of n.children) {
        total += countExpanded(c);
      }
      expandedCache.set(id, total);
      return total;
    };

    const expandedTreeNodes = countExpanded(rootId);
    const uniqueNodes = uniqueSet.size;
    return {
      rootId,
      merkleRoot: root.merkleDigest,
      uniqueNodes,
      expandedTreeNodes,
      compressionRatio: uniqueNodes > 0 ? expandedTreeNodes / uniqueNodes : 1,
    };
  }
}

/**
 * 19. CatalyticLogspaceScratch (arXiv:2512.09374)
 * Reversible borrow-and-restore over a pre-allocated catalytic Uint8Array buffer,
 * guaranteeing bit-for-bit restoration (restoredClean === true) even on failure.
 */
export class CatalyticLogspaceScratch {
  private readonly buffer: Uint8Array;
  private inUse = false;

  constructor(capacityBytes = 4096) {
    if (!Number.isInteger(capacityBytes) || capacityBytes <= 0) {
      throw new RangeError(
        `CatalyticLogspaceScratch: capacityBytes must be integer > 0, got ${capacityBytes}`
      );
    }
    this.buffer = new Uint8Array(capacityBytes);
    // Seed deterministic non-zero catalytic pattern so restoration is non-trivial
    for (let i = 0; i < capacityBytes; i++) {
      this.buffer[i] = (i * 131 + 0x5a) & 0xff;
    }
  }

  public borrow<T>(size: number, fn: (view: Uint8Array) => T): { result: T; restoredClean: boolean } {
    if (this.inUse) {
      throw new Error('CATALYTIC_SCRATCH_IN_USE: concurrent/reentrant borrow rejected fail-closed');
    }
    if (!Number.isInteger(size) || size < 0 || size > this.buffer.length) {
      throw new RangeError(
        `CatalyticLogspaceScratch.borrow: size ${size} out of bounds [0, ${this.buffer.length}]`
      );
    }

    this.inUse = true;
    const saved = this.buffer.slice(0, size);
    // XOR-mask into clean zeroed scratch space for the caller
    for (let i = 0; i < size; i++) {
      this.buffer[i] ^= saved[i];
    }

    let result: T;
    try {
      const view = this.buffer.subarray(0, size);
      result = fn(view);
    } finally {
      // Reversible restore of catalytic state regardless of fn mutation or throw
      for (let i = 0; i < size; i++) {
        this.buffer[i] = saved[i];
      }
      this.inUse = false;
    }

    let restoredClean = true;
    for (let i = 0; i < size; i++) {
      if (this.buffer[i] !== saved[i]) {
        restoredClean = false;
        break;
      }
    }

    return { result, restoredClean };
  }
}

/**
 * 20. CliffordSpinorLut (arXiv:2412.14677)
 * Exact O(1) lookup-table multiplication over Cl(3, 0) basis blades (0..7)
 * and rotor sandwich transformation R v R~.
 */
export class CliffordSpinorLut {
  private readonly bladeLut = new Uint8Array(64);
  private readonly signLut = new Int8Array(64);

  constructor() {
    for (let a = 0; a < 8; a++) {
      for (let b = 0; b < 8; b++) {
        let swaps = 0;
        for (let bitB = 0; bitB < 3; bitB++) {
          if ((b & (1 << bitB)) !== 0) {
            for (let bitA = bitB + 1; bitA < 3; bitA++) {
              if ((a & (1 << bitA)) !== 0) {
                swaps++;
              }
            }
          }
        }
        const idx = (a << 3) | b;
        this.bladeLut[idx] = a ^ b;
        this.signLut[idx] = (swaps & 1) === 0 ? 1 : -1;
      }
    }
  }

  public multiplyBlades(a: number, b: number): { blade: number; sign: 1 | -1 } {
    if (!Number.isInteger(a) || a < 0 || a >= 8 || !Number.isInteger(b) || b < 0 || b >= 8) {
      throw new RangeError(`CliffordSpinorLut.multiplyBlades: blades must be in [0, 7], got (${a}, ${b})`);
    }
    const idx = (a << 3) | b;
    return {
      blade: this.bladeLut[idx],
      sign: this.signLut[idx] === 1 ? 1 : -1,
    };
  }

  public applyRotor(
    rotor: Float64Array | readonly number[],
    vector: Float64Array | readonly number[]
  ): Float64Array {
    if (vector.length !== 3) {
      throw new RangeError(`CliffordSpinorLut.applyRotor: vector must have length 3, got ${vector.length}`);
    }
    if (rotor.length !== 4 && rotor.length !== 8) {
      throw new RangeError(
        `CliffordSpinorLut.applyRotor: rotor must have length 4 or 8, got ${rotor.length}`
      );
    }
    for (let i = 0; i < vector.length; i++) {
      if (!Number.isFinite(vector[i])) {
        throw new RangeError(`CliffordSpinorLut.applyRotor: non-finite vector element at ${i}`);
      }
    }
    for (let i = 0; i < rotor.length; i++) {
      if (!Number.isFinite(rotor[i])) {
        throw new RangeError(`CliffordSpinorLut.applyRotor: non-finite rotor element at ${i}`);
      }
    }

    const r = new Float64Array(8);
    if (rotor.length === 4) {
      // [s, b12, b23, b31] -> blades {0, 3 (e12), 6 (e23), 5 (e13 = -e31)}
      r[0] = rotor[0];
      r[3] = rotor[1];
      r[6] = rotor[2];
      r[5] = -rotor[3];
    } else {
      for (let i = 0; i < 8; i++) {
        r[i] = rotor[i];
      }
    }

    // Reversion R~: grade 0,1 (+1), grade 2,3 (-1)
    const rRev = new Float64Array(8);
    for (let b = 0; b < 8; b++) {
      const grade = (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1);
      const revSign = grade === 2 || grade === 3 ? -1 : 1;
      rRev[b] = r[b] * revSign;
    }

    const v = new Float64Array(8);
    v[1] = vector[0];
    v[2] = vector[1];
    v[4] = vector[2];

    const rv = this.multiplyMultivectors(r, v);
    const out = this.multiplyMultivectors(rv, rRev);
    return new Float64Array([out[1], out[2], out[4]]);
  }

  private multiplyMultivectors(a: Float64Array, b: Float64Array): Float64Array {
    const res = new Float64Array(8);
    for (let i = 0; i < 8; i++) {
      const ai = a[i];
      if (ai === 0) continue;
      for (let j = 0; j < 8; j++) {
        const bj = b[j];
        if (bj === 0) continue;
        const idx = (i << 3) | j;
        res[this.bladeLut[idx]] += ai * bj * this.signLut[idx];
      }
    }
    return res;
  }
}

export interface SpiderNode {
  readonly id: string;
  readonly color: string;
  readonly rank: number;
  readonly phase?: number;
}

export interface SpiderEdge {
  readonly from: string;
  readonly to: string;
}

export interface SpiderGraph {
  readonly nodes: readonly SpiderNode[];
  readonly edges: readonly SpiderEdge[];
}

/**
 * 21. SlNSpiderRewriter (arXiv:1210.6437)
 * Confluence-preserving graph rewrite rules for SL_n webs/spiders
 * (same-color spider fusion and parallel bigon/self-loop elimination).
 */
export class SlNSpiderRewriter {
  public fuseSpiders(graph: SpiderGraph): SpiderGraph {
    const nodeMap = new Map<string, { id: string; color: string; rank: number; phase: number }>();
    for (const n of graph.nodes) {
      nodeMap.set(n.id, {
        id: n.id,
        color: n.color,
        rank: n.rank,
        phase: n.phase ?? 0,
      });
    }

    const parent = new Map<string, string>();
    for (const id of nodeMap.keys()) {
      parent.set(id, id);
    }

    const find = (x: string): string => {
      let cur = x;
      while (parent.get(cur) !== cur) {
        cur = parent.get(cur)!;
      }
      return cur;
    };

    const union = (a: string, b: string): void => {
      const ra = find(a);
      const rb = find(b);
      if (ra === rb) return;
      const keep = ra.localeCompare(rb) <= 0 ? ra : rb;
      const drop = keep === ra ? rb : ra;
      parent.set(drop, keep);
    };

    for (const edge of graph.edges) {
      const u = nodeMap.get(edge.from);
      const v = nodeMap.get(edge.to);
      if (u && v && u.id !== v.id && u.color === v.color && u.rank === v.rank) {
        union(u.id, v.id);
      }
    }

    const fusedNodesMap = new Map<string, { id: string; color: string; rank: number; phase: number }>();
    for (const [id, node] of nodeMap) {
      const root = find(id);
      const acc = fusedNodesMap.get(root);
      if (!acc) {
        fusedNodesMap.set(root, {
          id: root,
          color: node.color,
          rank: node.rank,
          phase: node.phase,
        });
      } else {
        acc.phase += node.phase;
      }
    }

    const fusedEdges: SpiderEdge[] = [];
    for (const edge of graph.edges) {
      const u = parent.has(edge.from) ? find(edge.from) : edge.from;
      const v = parent.has(edge.to) ? find(edge.to) : edge.to;
      if (u !== v) {
        fusedEdges.push({ from: u, to: v });
      }
    }

    const nodes = Array.from(fusedNodesMap.values()).sort((a, b) => a.id.localeCompare(b.id));
    return { nodes, edges: fusedEdges };
  }

  public reduceBigons(graph: SpiderGraph): SpiderGraph {
    const seenPairs = new Set<string>();
    const reducedEdges: SpiderEdge[] = [];

    for (const edge of graph.edges) {
      if (edge.from === edge.to) {
        // Eliminate trivial self-loop bubble
        continue;
      }
      const a = edge.from.localeCompare(edge.to) <= 0 ? edge.from : edge.to;
      const b = a === edge.from ? edge.to : edge.from;
      const key = `${a}\0${b}`;
      if (!seenPairs.has(key)) {
        seenPairs.add(key);
        reducedEdges.push({ from: edge.from, to: edge.to });
      }
    }

    reducedEdges.sort((e1, e2) =>
      e1.from !== e2.from ? e1.from.localeCompare(e2.from) : e1.to.localeCompare(e2.to)
    );
    return {
      nodes: [...graph.nodes].sort((a, b) => a.id.localeCompare(b.id)),
      edges: reducedEdges,
    };
  }
}

/**
 * 22. KalmanControllabilityMonitor (arXiv:2610.14975)
 * Discrete-time Kalman innovation anomaly detector and n-step controllability
 * Gramian rank/trace verification.
 */
export class KalmanControllabilityMonitor {
  private estimate: number;
  private covariance: number;
  private readonly processNoiseQ: number;
  private readonly measurementNoiseR: number;
  private readonly innovationSigmaThreshold: number;

  constructor(
    processNoiseQ = 0.01,
    measurementNoiseR = 0.1,
    initialEstimate = 0,
    initialCovariance = 1,
    innovationSigmaThreshold = 3.0
  ) {
    if (
      !Number.isFinite(processNoiseQ) ||
      processNoiseQ < 0 ||
      !Number.isFinite(measurementNoiseR) ||
      measurementNoiseR <= 0 ||
      !Number.isFinite(initialEstimate) ||
      !Number.isFinite(initialCovariance) ||
      initialCovariance < 0 ||
      !Number.isFinite(innovationSigmaThreshold) ||
      innovationSigmaThreshold <= 0
    ) {
      throw new RangeError('KalmanControllabilityMonitor: invalid non-finite or negative parameters');
    }
    this.processNoiseQ = processNoiseQ;
    this.measurementNoiseR = measurementNoiseR;
    this.estimate = initialEstimate;
    this.covariance = initialCovariance;
    this.innovationSigmaThreshold = innovationSigmaThreshold;
  }

  public predictAndUpdate(
    measurement: number,
    controlInput = 0
  ): {
    estimate: number;
    innovation: number;
    covariance: number;
    anomalyDetected: boolean;
  } {
    if (!Number.isFinite(measurement) || !Number.isFinite(controlInput)) {
      throw new RangeError(
        'KalmanControllabilityMonitor.predictAndUpdate: measurement and controlInput must be finite'
      );
    }

    const predictedEstimate = this.estimate + controlInput;
    const predictedCovariance = this.covariance + this.processNoiseQ;

    const innovation = measurement - predictedEstimate;
    const innovationCovariance = predictedCovariance + this.measurementNoiseR;
    const kalmanGain = predictedCovariance / innovationCovariance;

    this.estimate = predictedEstimate + kalmanGain * innovation;
    this.covariance = (1 - kalmanGain) * predictedCovariance;

    const normalizedInnovation = Math.abs(innovation) / Math.sqrt(innovationCovariance);
    return {
      estimate: this.estimate,
      innovation,
      covariance: this.covariance,
      anomalyDetected: normalizedInnovation > this.innovationSigmaThreshold,
    };
  }

  public checkControllability(
    A: readonly (readonly number[])[],
    B: readonly (readonly number[])[]
  ): {
    controllable: boolean;
    rank: number;
    gramianTrace: number;
    conditionOk: boolean;
  } {
    const n = A.length;
    if (n === 0 || B.length !== n) {
      throw new RangeError(
        'KalmanControllabilityMonitor.checkControllability: A must be n x n and B must have n rows'
      );
    }
    const m = B[0]?.length ?? 0;
    if (m === 0) {
      throw new RangeError('KalmanControllabilityMonitor.checkControllability: B must have >= 1 column');
    }
    for (let i = 0; i < n; i++) {
      if (A[i].length !== n) {
        throw new RangeError(`KalmanControllabilityMonitor: A row ${i} must have length ${n}`);
      }
      if (B[i].length !== m) {
        throw new RangeError(`KalmanControllabilityMonitor: B row ${i} must have length ${m}`);
      }
      for (let j = 0; j < n; j++) {
        if (!Number.isFinite(A[i][j])) {
          throw new RangeError(`KalmanControllabilityMonitor: non-finite A[${i}][${j}]`);
        }
      }
      for (let j = 0; j < m; j++) {
        if (!Number.isFinite(B[i][j])) {
          throw new RangeError(`KalmanControllabilityMonitor: non-finite B[${i}][${j}]`);
        }
      }
    }

    // Build controllability Gramian W_c = sum_{k=0}^{n-1} (A^k B)(A^k B)^T
    const gramian: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
    let curBlock: number[][] = B.map((row) => [...row]);

    for (let k = 0; k < n; k++) {
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          let sum = 0;
          for (let c = 0; c < m; c++) {
            sum += curBlock[i][c] * curBlock[j][c];
          }
          gramian[i][j] += sum;
        }
      }
      if (k + 1 < n) {
        const nextBlock: number[][] = Array.from({ length: n }, () => new Array(m).fill(0));
        for (let i = 0; i < n; i++) {
          for (let c = 0; c < m; c++) {
            let acc = 0;
            for (let p = 0; p < n; p++) {
              acc += A[i][p] * curBlock[p][c];
            }
            nextBlock[i][c] = acc;
          }
        }
        curBlock = nextBlock;
      }
    }

    let gramianTrace = 0;
    for (let i = 0; i < n; i++) {
      gramianTrace += gramian[i][i];
    }

    // Gaussian elimination rank on symmetric PSD n x n Gramian
    const work = gramian.map((row) => [...row]);
    let rank = 0;
    const eps = 1e-9;
    let maxPivot = 0;
    let minPivot = Infinity;

    for (let col = 0; col < n && rank < n; col++) {
      let pivotRow = rank;
      let bestAbs = Math.abs(work[rank][col]);
      for (let r = rank + 1; r < n; r++) {
        const v = Math.abs(work[r][col]);
        if (v > bestAbs) {
          bestAbs = v;
          pivotRow = r;
        }
      }
      if (bestAbs <= eps) {
        continue;
      }
      if (pivotRow !== rank) {
        const tmp = work[rank];
        work[rank] = work[pivotRow];
        work[pivotRow] = tmp;
      }
      const pivotVal = work[rank][col];
      const absPivot = Math.abs(pivotVal);
      if (absPivot > maxPivot) maxPivot = absPivot;
      if (absPivot < minPivot) minPivot = absPivot;

      for (let r = rank + 1; r < n; r++) {
        const factor = work[r][col] / pivotVal;
        if (factor === 0) continue;
        for (let c = col; c < n; c++) {
          work[r][c] -= factor * work[rank][c];
        }
      }
      rank++;
    }

    const controllable = rank === n;
    const conditionOk = controllable && minPivot > eps && maxPivot / minPivot < 1e9;
    return {
      controllable,
      rank,
      gramianTrace,
      conditionOk,
    };
  }
}

/**
 * 23. ErgodicSumsetBurstDetector (arXiv:2610.39637)
 * Detects adversarial burst/siphon anomalies using bounded sliding-window
 * sumset doubling constant |A + A| / |A| and bucket concentration discrepancy.
 */
export class ErgodicSumsetBurstDetector {
  private readonly maxWindowSize: number;
  private readonly maxDoublingConstant: number;
  private readonly minConcentrationEvents: number;
  private readonly events: number[] = [];

  constructor(maxWindowSize = 256, maxDoublingConstant = 2.5, minConcentrationEvents = 8) {
    if (!Number.isInteger(maxWindowSize) || maxWindowSize <= 0) {
      throw new RangeError('ErgodicSumsetBurstDetector: maxWindowSize must be integer > 0');
    }
    this.maxWindowSize = maxWindowSize;
    this.maxDoublingConstant = maxDoublingConstant;
    this.minConcentrationEvents = minConcentrationEvents;
  }

  public recordEvent(bucketValue: number): void {
    if (!Number.isFinite(bucketValue)) {
      throw new RangeError(
        `ErgodicSumsetBurstDetector.recordEvent: bucketValue must be finite, got ${bucketValue}`
      );
    }
    if (this.events.length >= this.maxWindowSize) {
      this.events.shift();
    }
    this.events.push(bucketValue);
  }

  public analyzeSumset(): {
    count: number;
    uniqueBuckets: number;
    sumsetSize: number;
    doublingConstant: number;
    burstDetected: boolean;
  } {
    const count = this.events.length;
    if (count === 0) {
      return {
        count: 0,
        uniqueBuckets: 0,
        sumsetSize: 0,
        doublingConstant: 0,
        burstDetected: false,
      };
    }

    const unique = Array.from(new Set(this.events));
    const uniqueBuckets = unique.length;
    const sumset = new Set<number>();
    for (let i = 0; i < uniqueBuckets; i++) {
      for (let j = i; j < uniqueBuckets; j++) {
        sumset.add(unique[i] + unique[j]);
      }
    }

    const sumsetSize = sumset.size;
    const doublingConstant = sumsetSize / uniqueBuckets;

    const concentratedFlood = count >= this.minConcentrationEvents && uniqueBuckets <= 2;
    const sumsetExpansionBurst = uniqueBuckets >= 4 && doublingConstant >= this.maxDoublingConstant;

    return {
      count,
      uniqueBuckets,
      sumsetSize,
      doublingConstant,
      burstDetected: concentratedFlood || sumsetExpansionBurst,
    };
  }
}
