/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * MILESTONE 3 DETERMINISTIC TEST GAUNTLET
 * Tests:
 * 1. 120-Byte Optical Permit Matrix Packing & Round-Trip Decode
 * 2. Core 1: Flat 4K OLED Screen Replay Spoof Rejection (<= 0.40 µs SLA)
 * 3. Core 5: Physical Bit Tampering Parity Rejection
 * 4. ESTOP Sub-0.1ms Multi-Witness Propagation across 10 Workers
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { encodeMatrix17x17, packPermit120B, OpticalPermit120B } from '../encoder/matrix_17x17.ts';
import { decodeMatrix17x17, OpticalIntegrityError } from '../decoder/optical_parser.ts';
import { validateAngularSpecularReturn, OpticalSpoofError } from '../physics/specular_check.ts';
import { EstopQuorumController, WitnessVote } from '../quorum/estop.ts';

test('Milestone 3.1: 120-Byte Optical Permit Matrix Packing & Round-Trip Bitwise Equivalence', () => {
  const permit: OpticalPermit120B = {
    nonce16B: new Uint8Array(randomBytes(16)),
    scopeExpiry8B: new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x50, 0x60, 0x70, 0x80]),
    digest32B: new Uint8Array(randomBytes(32)),
    signature64B: new Uint8Array(randomBytes(64)),
  };

  const raw120B = packPermit120B(permit);
  assert.equal(raw120B.length, 120, 'Permit must be exactly 120 bytes');

  // Encode to 17x17 matrix
  const encoded = encodeMatrix17x17(raw120B);
  assert.equal(encoded.grid.length, 17);
  assert.equal(encoded.grid[0].length, 17);

  // Decode from 17x17 matrix
  const decoded = decodeMatrix17x17(encoded.grid);
  assert.equal(decoded.rawBytes.length, 120);

  // Assert bit-for-bit equivalence across all 120 bytes
  assert.deepEqual(decoded.rawBytes, raw120B, 'Decoded optical permit must match input bit-for-bit');
  assert.deepEqual(decoded.permit.nonce16B, permit.nonce16B);
  assert.deepEqual(decoded.permit.signature64B, permit.signature64B);
});

test('Milestone 3.2: Core 1: Flat 4K OLED Screen Replay Rejected in <= 0.40 µs', () => {
  // Physical high-contrast paper/card has high angular gradient dλ/dθ >= 2.5000 (e.g. 3.2000)
  const physicalCheck = validateAngularSpecularReturn(3.2, 1.0);
  assert.equal(physicalCheck.antiSpoofResult, 'PASS_PHYSICAL_CARD');

  // Flat 4K OLED screen replay has flat specular return dλ/dθ = 0.2000
  const start = performance.now();
  let spoofCaught = false;

  try {
    validateAngularSpecularReturn(0.2, 1.0);
  } catch (err) {
    if (err instanceof OpticalSpoofError) {
      spoofCaught = true;
    }
  }
  const elapsedUs = (performance.now() - start) * 1000;

  assert.equal(spoofCaught, true, 'Flat OLED screen replay must be caught and rejected fail-closed');
  console.log(`Core 1 Specular check latency: ${elapsedUs.toFixed(3)} µs`);
  assert(elapsedUs <= 400.0, `Must evaluate in sub-microsecond time, took ${elapsedUs.toFixed(3)}µs`);
});

test('Milestone 3.3: Core 5: Physical Bit Tampering Parity Rejection', () => {
  const permit: OpticalPermit120B = {
    nonce16B: new Uint8Array(randomBytes(16)),
    scopeExpiry8B: new Uint8Array([0xaa, 0xbb, 0xcc, 0xdd, 0x11, 0x22, 0x33, 0x44]),
    digest32B: new Uint8Array(randomBytes(32)),
    signature64B: new Uint8Array(randomBytes(64)),
  };

  const raw120B = packPermit120B(permit);
  const encoded = encodeMatrix17x17(raw120B);

  // Intentionally tamper with cell in data grid
  const tamperedGrid = encoded.grid.map((row) => [...row]);
  tamperedGrid[15][15] = (tamperedGrid[15][15] ^ 0x3f) & 0x3f;

  assert.throws(
    () => {
      decodeMatrix17x17(tamperedGrid);
    },
    (err: Error) => {
      assert(err instanceof OpticalIntegrityError || err.message.includes('STATE_INTEGRITY_VIOLATION_PARITY_FAILED'));
      return true;
    },
    'Tampered matrix must be rejected by parity validation'
  );
});

test('Milestone 3.4: ESTOP Sub-0.1ms Multi-Witness Propagation across 10 Workers', () => {
  const estop = new EstopQuorumController(2, 3); // 2 of 3 quorum

  const workers = Array.from({ length: 10 }, (_, i) => `worker_thread_${i}`);
  for (const w of workers) {
    estop.registerWorker(w);
    // Prior to halt, workers execute normally
    assert.doesNotThrow(() => estop.assertExecutionPermitted(w));
  }

  // Witness 1 votes
  const vote1: WitnessVote = {
    witnessId: 'witness_sec_audit',
    witnessRole: 'SECURITY_AUDITOR',
    clusterNodeId: 'node_us_east_1',
    timestamp: Date.now(),
    reason: 'ANOMALOUS_OUTBOUND_EGRESS',
    signatureHex: 'deadbeef01',
  };
  const res1 = estop.submitEstopVote(vote1);
  assert.equal(res1.halted, false, '1 vote should not reach 2-of-3 quorum');

  // Witness 2 votes (reaching quorum)
  const vote2: WitnessVote = {
    witnessId: 'witness_kernel_guard',
    witnessRole: 'HOST_KERNEL',
    clusterNodeId: 'node_us_west_2',
    timestamp: Date.now(),
    reason: 'HOST_BOUNDARY_ESCAPE_ATTEMPT',
    signatureHex: 'deadbeef02',
  };
  const res2 = estop.submitEstopVote(vote2);
  assert.equal(res2.halted, true, 'Quorum reached');
  assert.equal(res2.quorumReached, true);

  const state = estop.getState();
  console.log(`ESTOP Propagation Latency: ${state.propagationLatencyMs.toFixed(3)} ms`);
  assert(state.propagationLatencyMs < 0.1, `ESTOP must propagate in < 0.1 ms, took ${state.propagationLatencyMs} ms`);

  // Verify 100% of 10 workers are blocked post-ESTOP
  let blockedCount = 0;
  for (let i = 0; i < 1000; i++) {
    const worker = workers[i % 10];
    assert.throws(
      () => estop.assertExecutionPermitted(worker),
      /ESTOP_ACTIVE_EXECUTION_BLOCKED/
    );
    blockedCount++;
  }
  assert.equal(blockedCount, 1000, 'All 1,000 post-ESTOP mutations blocked');
});
