/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * TELEMETRY COMPLIANCE SUITE
 * Validates:
 * 1. Logger overhead < 1.2 µs per log event
 * 2. Secret scrubbing in logger
 * 3. OpenTelemetry 6-stage distributed tracing span capture
 * 4. Prometheus OpenMetrics format export
 */

import assert from 'node:assert/strict';
import { VeklomLogger } from '../core/telemetry/logger.ts';
import { VeklomTracer } from '../core/telemetry/tracer.ts';
import { VeklomMetricsRegistry } from '../core/telemetry/metrics.ts';

console.log('📊 Starting Telemetry Compliance Tests...');

// 1. Logger Overhead Benchmark
const logger = new VeklomLogger({ milestonePhase: 'M01_INVARIANT' });
const iterations = 5000;
const logCtx = {
  traceId: 'trace_001',
  opId: 'op_consequence_001',
  stage: '02_CAPPO_AUTHORITY',
  deltaC: '0',
};

// Warmup JIT compiler
for (let i = 0; i < 2000; i++) {
  logger.info('Warmup log entry', logCtx);
}
logger.clear();

const start = performance.now();
for (let i = 0; i < iterations; i++) {
  logger.info('Executing capability check', logCtx);
}
const elapsedUs = (performance.now() - start) * 1000 / iterations;
console.log(`Logger overhead: ${elapsedUs.toFixed(3)} µs/op (Target: < 1.2 µs)`);
assert(elapsedUs < 1.2, `Logger overhead must be < 1.2 µs, got ${elapsedUs.toFixed(3)} µs`);

// 2. Secret Scrubbing Check
const scrubbed = logger.info('Attempting egress with key sk-live-1234567890abcdef1234567890 and Bearer eyJhbGciOi');
assert(!scrubbed.message.includes('sk-live'), 'Secret must be redacted');
assert(scrubbed.message.includes('[REDACTED_SECRET]'), 'Must include [REDACTED_SECRET] tag');

// 3. OpenTelemetry Distributed Tracing Spans
const tracer = new VeklomTracer();
const { traceId, rootSpan } = tracer.startTrace('agent_session_trace');

const stages = [
  'cappo.need_evaluation',
  'lockerphycer.secret_resolution',
  'cappo.lease_burn',
  'virtualdb.wal_interception',
  'sink.execution',
  'gnomledger.evidence_commit',
];

for (const stageName of stages) {
  const span = tracer.startSpan(traceId, stageName, rootSpan.spanId);
  tracer.endSpan(span.spanId, 'OK', { 'stage.executed': true });
}
tracer.endSpan(rootSpan.spanId, 'OK');

const completedSpans = tracer.getCompletedSpans();
assert.equal(completedSpans.length, 7, 'Must record 1 root span + 6 execution stage spans');
console.log('✅ OpenTelemetry 6-Stage Distributed Tracing verified.');

// 4. Prometheus Metrics & Alerting Engine
const metrics = new VeklomMetricsRegistry();
metrics.recordCryptoEvalSeconds(0.000004); // 4 µs (within 5.32 µs baseline)
metrics.recordEstopPropagationSeconds(0.000045); // 0.045 ms (within 0.051 ms baseline)
metrics.recordHostileDeltaC(0); // Strict 0

const openMetricsText = metrics.toPrometheusText();
assert(openMetricsText.includes('veklom_crypto_eval_duration_seconds'));
assert(openMetricsText.includes('veklom_estop_propagation_seconds 0.000045'));
assert(openMetricsText.includes('veklom_hostile_delta_c_cents 0'));
assert.equal(metrics.getActiveAlerts().length, 0, 'Nominal metrics should trigger 0 alerts');

// Test SEV-1 alert trigger on hostile delta C
metrics.recordHostileDeltaC(500); // 500 cents hostile spend attempted
const alerts = metrics.getActiveAlerts();
assert.equal(alerts.length, 1);
assert.equal(alerts[0].severity, 'CRITICAL');
assert(alerts[0].message.includes('SEV-1 LAW 0 VIOLATION'));
console.log('✅ Prometheus Metrics & SEV-1 Alerting verified.');

console.log('🎉 All Telemetry Compliance checks passed 100% green!');
process.exit(0);
