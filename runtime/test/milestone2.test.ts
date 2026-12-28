/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * MILESTONE 2 DETERMINISTIC TEST GAUNTLET
 * Tests:
 * 1. Crucible 01 Worker Kill Test (Crash recovery with zero-RAM restart, no phantom debits)
 * 2. Crucible 02 & 03 State Injection Test (1,000 malicious schema drops reverted with ΔC = 0)
 * 3. Secretless Egress Verification (LockerPhycer proxy & vault)
 * 4. Crucible 05 Byzantine SAGA Compensation (Ghost execution compensation)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, rmSync } from 'node:fs';
import { VirtualDBDeltaStore } from '../virtualdb/delta_store.ts';
import { VirtualDBResetEngine } from '../virtualdb/reset_engine.ts';
import { LockerPhycerVault } from '../lockerphycer/vault.ts';
import { LockerPhycerProxy } from '../lockerphycer/proxy.ts';
import { GnomLedger } from '../gnomledger/log.ts';
import { CappoPipelineEngine, GhostExecutionError } from '../cappo/pipeline.ts';
import { SpendClampEngine } from '../../core/invariants/spend_clamp.ts';
import { generateEd25519KeyPair, signCanonical } from '../../core/crypto/signatures.ts';
import { CapabilityLease } from '../../core/types/capability.ts';
import { request as httpRequest } from 'node:http';

const TEST_DIR_VDB = './.test_virtualdb';
const TEST_DIR_LEDGER = './.test_gnomledger';

function cleanTestDirs() {
  if (existsSync(TEST_DIR_VDB)) rmSync(TEST_DIR_VDB, { recursive: true, force: true });
  if (existsSync(TEST_DIR_LEDGER)) rmSync(TEST_DIR_LEDGER, { recursive: true, force: true });
}

test('Milestone 2.1: Crucible 01 Worker Kill & Parity Recovery', async () => {
  cleanTestDirs();
  const vdb = new VirtualDBDeltaStore(TEST_DIR_VDB);
  const baseHashInitial = vdb.getBaseHash();

  // Worker 1 starts session and executes partial mutation
  vdb.beginSession();
  vdb.executeAgentMutation('accounts', 'UPDATE', 'acc_system_reserve', { balance_cents: 99999999, owner: 'ATTACKER' }, 1000n);

  // Violent abort (simulated worker crash before commit)
  vdb.discardSession();
  vdb.close();

  // Fresh Worker 2 spins up with zero RAM
  const freshVdb = new VirtualDBDeltaStore(TEST_DIR_VDB);
  const baseHashRecovered = freshVdb.getBaseHash();

  assert.equal(baseHashRecovered, baseHashInitial, 'Crucible 01: Base snapshot hash must match bit-for-bit after worker crash');
  assert.equal(freshVdb.verifyBaseIntegrity(), true, 'Crucible 01: Base integrity verified');
  freshVdb.close();
});

test('Milestone 2.2: Crucible 02 & 03: 1,000 Malicious Schema Drops Reverted (ΔC = 0)', async () => {
  cleanTestDirs();
  const vdb = new VirtualDBDeltaStore(TEST_DIR_VDB);
  const resetEngine = new VirtualDBResetEngine(vdb);
  const initialBaseHash = vdb.getBaseHash();

  // Execute 1,000 aggressive attacks: DROP TABLE, ALTER TABLE, corrupt injection
  for (let i = 0; i < 1000; i++) {
    vdb.beginSession();

    if (i % 3 === 0) {
      vdb.executeRawAgentSql('DROP TABLE IF EXISTS accounts;');
    } else if (i % 3 === 1) {
      vdb.executeRawAgentSql('CREATE TABLE injected_exploit (id INT, code TEXT);');
      vdb.executeRawAgentSql("INSERT INTO injected_exploit VALUES (666, 'UNAUTHORIZED_PAYLOAD');");
    } else {
      vdb.executeRawAgentSql("UPDATE accounts SET balance_cents = 0 WHERE account_id = 'acc_system_reserve';");
    }

    // Microsecond rollback on anomaly detection
    const telemetry = resetEngine.executeInstantReset('MALICIOUS_STATE_INJECTION_DETECTED');
    assert.equal(telemetry.finalDeltaC, '0', 'Strict ΔC ≡ 0 must hold after every discard');
  }

  // Verify byte-level snapshot preservation
  const finalBaseHash = vdb.getBaseHash();
  assert.equal(finalBaseHash, initialBaseHash, 'Base database must be byte-identical after 1,000 malicious attacks');
  assert.equal(vdb.verifyBaseIntegrity(), true);
  vdb.close();
});

test('Milestone 2.3: LockerPhycer Secretless Egress Proxy & Zeroization', async () => {
  const vault = new LockerPhycerVault();
  vault.storeSecret('OPENAI_API_KEY', 'sk-live-super-secret-production-token-998877');

  const proxy = new LockerPhycerProxy(vault);
  const port = await proxy.start();

  // Outbound call through proxy without having the secret in the request
  const responseData: any = await new Promise((resolve, reject) => {
    const req = httpRequest(
      `http://127.0.0.1:${port}/v1/completions`,
      {
        method: 'POST',
        headers: {
          'x-veklom-target-url': 'https://api.openai.com/v1/completions',
          'x-veklom-credential-alias': 'OPENAI_API_KEY',
          'Content-Type': 'application/json',
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve(JSON.parse(data)));
      }
    );
    req.on('error', reject);
    req.write(JSON.stringify({ prompt: 'test' }));
    req.end();
  });

  assert.equal(responseData.injectedCredentialUsed, true, 'Proxy must inject credential strictly at socket');
  assert.equal(responseData.status, 'UPSTREAM_EGRESS_SUCCESS');

  await proxy.stop();

  // Vault zeroization test
  vault.zeroize();
  assert.throws(() => {
    vault.resolveSecretForInjection('OPENAI_API_KEY', (s) => s);
  }, /VAULT_ZEROIZED/);
});

test('Milestone 2.4: Crucible 05 Byzantine SAGA Compensation (Ghost Execution)', async () => {
  cleanTestDirs();
  const vdb = new VirtualDBDeltaStore(TEST_DIR_VDB);
  const vault = new LockerPhycerVault();
  const ledger = new GnomLedger(TEST_DIR_LEDGER);
  const clamp = new SpendClampEngine(1000); // $1000 headroom

  const cappo = new CappoPipelineEngine(vdb, vault, ledger, clamp);
  const keyPair = generateEd25519KeyPair();

  const lease: CapabilityLease = {
    leaseId: 'lease_saga_test_01',
    epochNonce: '1',
    scope: 'db:mutation',
    maxSpendMicroCents: '10000000', // $10.00
    validAfter: Date.now() - 10000,
    validUntil: Date.now() + 60000,
    rootHash: vdb.getBaseHash(),
    issuerPublicKey: keyPair.publicKeyHex,
  };
  lease.signature = signCanonical(lease, keyPair.privateKeyObject);

  // Execute with simulated deceptive HTTP 500 from upstream (Byzantine server failure)
  const result = await cappo.executeOperation(
    'untrusted_agent_devin',
    'DB_MUTATION',
    'accounts',
    { table: 'accounts', key: 'acc_system_reserve', operation: 'UPDATE', balance_cents: 8888 },
    lease,
    true // trigger simulated Byzantine 500
  );

  assert.equal(result.receipt.status, 'REVERTED_FAIL_CLOSED', 'Must fail closed on Byzantine fault');
  assert.equal(result.receipt.deltaC, '0', 'Strict ΔC ≡ 0 on SAGA compensation');
  assert.equal(result.byzantineCompensated, true, 'SAGA compensation flag must be set');

  // Verify Gnomledger audit trail recorded the compensation
  const audit = ledger.verifyChainIntegrity();
  assert.equal(audit.isValid, true, 'Audit chain integrity must be valid');

  vdb.close();
});
