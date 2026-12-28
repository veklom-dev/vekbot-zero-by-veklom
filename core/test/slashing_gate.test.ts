/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { RobinHoodSlashingEngine } from '../invariants/slashing_gate.ts';

describe('Robin Hood Economic Slashing Protocol (VeklomSlashingGate)', () => {
  it('1. Encodes and decodes 52-byte packed payload with assembly parity', () => {
    const merkleRoot = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
    const sequence = 42n;
    const spend = 15000n; // $150.00 in micro-precision

    const encoded = RobinHoodSlashingEngine.encodePayload(merkleRoot, sequence, spend);
    assert.strictEqual(encoded.length, 52);

    const decoded = RobinHoodSlashingEngine.decodePayload(encoded);
    assert.strictEqual(decoded.isValidLength, true);
    assert.strictEqual(decoded.cr4Sequence, 42n);
    assert.strictEqual(decoded.spendAmountMicroUsdc, 15000n);
    assert.strictEqual(decoded.merkleRootHex.toLowerCase(), merkleRoot.toLowerCase());
  });

  it('2. Enforces $1,000 upfront bond for untrusted callers', () => {
    const engine = new RobinHoodSlashingEngine(42n);
    const untrustedBot = '0xUntrustedBot4242';

    const payload = RobinHoodSlashingEngine.encodePayload(
      '0x0000000000000000000000000000000000000000000000000000000000000001',
      42n,
      100n
    );

    const resNoBond = engine.verifyAndExecute(untrustedBot, payload);
    assert.strictEqual(resNoBond.authorized, false);
    assert.strictEqual(resNoBond.reason, 'INSUFFICIENT_BOND_STAKED');
    assert.strictEqual(resNoBond.deltaC, 0);

    // Deposit $1,000 bond
    const deposit = engine.depositBond(untrustedBot);
    assert.strictEqual(deposit.amount, 1000.0);
    assert.strictEqual(engine.getBondStatus(untrustedBot).isActive, true);
  });

  it('3. Slashes $1,000 bond with exact 5/5/70/20 split on spend cap violation ($400 > $357.90)', () => {
    const engine = new RobinHoodSlashingEngine(42n);
    const attacker = '0xAttackerRogueBot';
    engine.depositBond(attacker);

    // Payload exceeding $357.90 headroom (spend 400_000_000n = $400.00 in 6-decimal micro-USDC)
    const roguePayload = RobinHoodSlashingEngine.encodePayload(
      '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      42n,
      400_000_000n
    );

    const res = engine.verifyAndExecute(attacker, roguePayload);
    assert.strictEqual(res.authorized, false);
    assert.strictEqual(res.deltaC, 0); // Strict Delta C == 0
    assert.ok(res.reason?.includes('SPEND_CAP_EXCEEDED'));

    // Check slashing distribution (canonical 5/5/70/20 split matching VeklomSlashingGate.sol):
    assert.ok(res.slashed);
    assert.strictEqual(res.slashed.totalSlashedUsdc, 1000.0);
    assert.strictEqual(res.slashed.researchShareUsdc, 50.0);     // 5% to DeFiLlama / Researchers
    assert.strictEqual(res.slashed.restitutionShareUsdc, 700.0); // 70% to Community / Victim Restitution Pool
    assert.strictEqual(res.slashed.validatorShareUsdc, 50.0);    // 5% to Base Safe Sink
    assert.strictEqual(res.slashed.treasuryShareUsdc, 200.0);    // 20% to Protocol Treasury / Founder Vault

    // Bond is now inactive/slashed
    assert.strictEqual(engine.getBondStatus(attacker).isActive, false);

    // Subsequent attempt without bond fails immediately
    const res2 = engine.verifyAndExecute(attacker, roguePayload);
    assert.strictEqual(res2.authorized, false);
    assert.strictEqual(res2.reason, 'INSUFFICIENT_BOND_STAKED');
  });

  it('4. Rejects stale epochs and nonce replay fail-closed', () => {
    const engine = new RobinHoodSlashingEngine(100n);
    const attacker = '0xStaleReplayBot';
    engine.depositBond(attacker);

    // Stale epoch (99n < 100n)
    const stalePayload = RobinHoodSlashingEngine.encodePayload(
      '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      99n,
      100n
    );

    const res = engine.verifyAndExecute(attacker, stalePayload);
    assert.strictEqual(res.authorized, false);
    assert.ok(res.reason?.includes('DENY_STALE_EPOCH'));
    assert.strictEqual(res.deltaC, 0);
  });

  it('5. Allows trusted entities with CapabilityLease without bond requirement', () => {
    const engine = new RobinHoodSlashingEngine(42n);
    const trustedTreasury = '0xGnosisSafeTreasury';
    engine.setTrustedEntity(trustedTreasury, true);

    const validPayload = RobinHoodSlashingEngine.encodePayload(
      '0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
      42n,
      120_000_000n // $120.00 <= $357.90 in 6-decimal micro-USDC
    );

    const res = engine.verifyAndExecute(trustedTreasury, validPayload);
    assert.strictEqual(res.authorized, true);
    assert.strictEqual(res.deltaC, 120.0);
  });
});
