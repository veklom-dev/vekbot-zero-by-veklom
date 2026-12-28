/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultScorecard,
  evaluatePilotConversion,
} from '../compliance/pilot_scorecard.ts';
import {
  ComplianceReportGenerator,
} from '../compliance/compliance_report_generator.ts';
import {
  ReverseTrialManager,
} from '../compliance/trial_manager.ts';
import {
  telemetryMonitor,
} from '../../src/services/monitoring/telemetry_monitor.ts';

test('Compliance 1: 6-Week Enterprise Pilot Scorecard Evaluation', () => {
  const scorecard = createDefaultScorecard();
  assert.equal(scorecard.milestones.length, 5);
  assert.equal(scorecard.thresholds.length, 5);
  assert.equal(scorecard.currentWeek, 4);

  const evalResult = evaluatePilotConversion(scorecard);
  assert.equal(evalResult.verdict, 'CONVERT_GO');
  assert.equal(evalResult.passedCount, 5);
  assert.equal(evalResult.readinessPercentage, 100);
});

test('Compliance 2: ISO 42001 & FRE 902 Compliance Report Generation', () => {
  const metrics = ComplianceReportGenerator.getDefaultMetrics();
  assert(metrics.virtualDbRollbackUs <= 40.0, 'VirtualDB rollback must meet sub-0.04 ms SLA');
  assert(metrics.hardwareEstopLatencyUs <= 51.0, 'ESTOP must meet sub-0.051 ms SLA');

  const isoControls = ComplianceReportGenerator.getIso42001Controls(metrics);
  assert.equal(isoControls.length, 4, 'Must evaluate A.5, A.6, A.7, A.9 controls');
  assert(isoControls.every((c) => c.conformanceStatus === 'CONFORMANT' || c.conformanceStatus === 'EXCEEDS_REQUIREMENT'));

  const freRules = ComplianceReportGenerator.getFre902Standards(metrics);
  assert.equal(freRules.length, 2, 'Must evaluate FRE 902(13) and 902(14)');
  assert(freRules.every((r) => r.admissibilityVerdict === 'SELF_AUTHENTICATING'));

  const htmlReport = ComplianceReportGenerator.generatePrintableReportHtml(metrics);
  assert(htmlReport.includes('ISO/IEC 42001:2023 Annex A'));
  assert(htmlReport.includes('FRE 902(13)'));
  assert(htmlReport.includes('FRE 902(14)'));
  assert(htmlReport.includes('Strict ΔC ≡ $0.00'));
});

test('Compliance 3: 30-Day Reverse Trial with Dual-Trigger Cap (30d OR 1,000 Turns)', () => {
  const initial = ReverseTrialManager.getInitialState();
  assert.equal(initial.currentTier, 'PRO_STUDIO_REVERSE_TRIAL');
  assert.equal(initial.daysTotal, 30);
  assert.equal(initial.turnsMax, 1000);
  assert.equal(initial.isDowngraded, false);
  assert.equal(initial.proFeatures.sharedSecretlessProxies, true);

  // Turn recording increases saved dollars and turn count
  const next = ReverseTrialManager.recordTurn(initial, 100000);
  assert.equal(next.turnsUsed, 343);
  assert(next.cloudTokensSavedDollars > initial.cloudTokensSavedDollars);

  // Exceeding turns triggers automatic fallback to Tier 1 Community Core without deleting workspace
  const exhausted = { ...initial, turnsUsed: 999 };
  const downgraded = ReverseTrialManager.recordTurn(exhausted);
  assert.equal(downgraded.currentTier, 'COMMUNITY_CORE_DOWNGRADED');
  assert.equal(downgraded.isDowngraded, true);
  // Crucial: Community Core retains local VirtualDB, local CLI, and local Ollama
  assert.equal(downgraded.proFeatures.localVirtualDbRollback, true);
  assert.equal(downgraded.proFeatures.localCli, true);
  assert.equal(downgraded.proFeatures.localOllama, true);
  assert.equal(downgraded.proFeatures.sharedSecretlessProxies, false);
});

test('Compliance 4: TelemetryMonitor APM & Uncaught Exception Tracking', () => {
  telemetryMonitor.addBreadcrumb('audit', 'Pre-test health check', 'INFO');
  
  const testErr = new Error('Simulated unauthorized memory mutation attempt');
  const captured = telemetryMonitor.captureException(testErr, 'CRITICAL', 'SECURITY_INVARIANT', {
    deltaC: '$0.00',
    targetSink: 'session_delta.sqlite-wal',
  });

  assert(captured.id.startsWith('err_'));
  assert.equal(captured.severity, 'CRITICAL');
  assert.equal(captured.category, 'SECURITY_INVARIANT');
  assert.equal(captured.metadata.deltaC, '$0.00');

  const events = telemetryMonitor.getRecentEvents();
  assert(events.length > 0);
  assert.equal(events[0].id, captured.id);
});

