/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * MILESTONE 6 DETERMINISTIC TEST GAUNTLET
 * Tests:
 * 1. Loopback Isolation Check (0.0.0.0 rejected fail-closed, bound strictly to 127.0.0.1)
 * 2. Sub-1.5 ms 99th Percentile Message Dispatch Benchmark (1,000 requests)
 * 3. Emergency Trigger Route (0.111 ms ESTOP propagation, epoch 42 -> 43, crimson alert)
 * 4. Courtroom-Admissible Evidence ZIP Export Endpoint
 * 5. Prometheus /metrics Endpoint: Performance Indicators, Circuit-Breaker Triggers & Optional Bearer Auth
 * 6. Live RFC 6455 WebSocket Telemetry Upgrade & Real-Time TCP/WebSocket Connection Statistics
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { request as httpRequest, Agent } from 'node:http';
import { createConnection } from 'node:net';
import { randomBytes, createHash } from 'node:crypto';
import { VeklomLocalDaemon } from '../server.ts';
import { readZipArchive } from '../../compliance/fre902/zip_packager.ts';

const TEST_STORAGE = './.test_daemon_store';
const WS_MAGIC_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function createKeepAliveAgent(): Agent {
  return new Agent({ keepAlive: true, maxSockets: 10 });
}

function getRequest(
  port: number,
  path: string,
  headers: Record<string, string> = {},
  agent?: Agent
): Promise<{ status: number; body: any; rawText: string; headers: any }> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      `http://127.0.0.1:${port}${path}`,
      { method: 'GET', headers, agent },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const fullBuf = Buffer.concat(chunks);
          const rawText = fullBuf.toString('utf-8');
          let parsed: any = fullBuf;
          if (res.headers['content-type']?.includes('application/json')) {
            try {
              parsed = JSON.parse(rawText);
            } catch {}
          } else if (res.headers['content-type']?.includes('text/plain')) {
            parsed = rawText;
          }
          resolve({ status: res.statusCode || 0, body: parsed, rawText, headers: res.headers });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function postRequest(port: number, path: string, bodyObj = {}): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      `http://127.0.0.1:${port}${path}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          resolve({ status: res.statusCode || 0, body: JSON.parse(data) });
        });
      }
    );
    req.on('error', reject);
    req.write(JSON.stringify(bodyObj));
    req.end();
  });
}

function parseMetricValue(prometheusText: string, metricLinePrefix: string): number | null {
  const lines = prometheusText.split('\n');
  for (const line of lines) {
    if (line.startsWith(metricLinePrefix + ' ')) {
      const val = Number(line.slice(metricLinePrefix.length + 1).trim());
      return Number.isFinite(val) ? val : null;
    }
  }
  return null;
}

function buildMaskedClientFrame(opcode: number, payload: Buffer): Buffer {
  const maskKey = randomBytes(4);
  const len = payload.length;
  const header = Buffer.allocUnsafe(2);
  header[0] = 0x80 | (opcode & 0x0f);
  header[1] = 0x80 | len; // valid for len < 126
  const maskedPayload = Buffer.allocUnsafe(len);
  for (let i = 0; i < len; i++) {
    maskedPayload[i] = payload[i] ^ maskKey[i & 3];
  }
  return Buffer.concat([header, maskKey, maskedPayload]);
}

function decodeServerFrames(buf: Buffer): Array<{ opcode: number; payload: Buffer }> {
  const frames: Array<{ opcode: number; payload: Buffer }> = [];
  let offset = 0;
  while (offset + 2 <= buf.length) {
    const opcode = buf[offset] & 0x0f;
    let payloadLen = buf[offset + 1] & 0x7f;
    let headerLen = 2;
    if (payloadLen === 126) {
      if (offset + 4 > buf.length) break;
      payloadLen = buf.readUInt16BE(offset + 2);
      headerLen = 4;
    }
    if (offset + headerLen + payloadLen > buf.length) break;
    const payload = buf.subarray(offset + headerLen, offset + headerLen + payloadLen);
    frames.push({ opcode, payload });
    offset += headerLen + payloadLen;
  }
  return frames;
}

test('Milestone 6.1: Loopback Isolation Check (0.0.0.0 rejected fail-closed)', async () => {
  const daemon = new VeklomLocalDaemon(TEST_STORAGE);

  // Attempting to bind 0.0.0.0 must be rejected
  await assert.rejects(
    async () => {
      await daemon.start(0, '0.0.0.0');
    },
    /SECURITY_VIOLATION/
  );

  // Binding 127.0.0.1 succeeds
  const port = await daemon.start(0, '127.0.0.1');
  assert(port > 0, 'Port must be assigned on 127.0.0.1');

  await daemon.stop();
});

test('Milestone 6.2: Sub-1.5 ms 99th Percentile Dispatch Benchmark across 1,000 Frames', async () => {
  const daemon = new VeklomLocalDaemon(TEST_STORAGE);
  const agent = createKeepAliveAgent();
  const port = await daemon.start(0, '127.0.0.1');

  // 1. Verify HTTP endpoint functions normally
  const httpRes = await getRequest(port, '/api/v1/telemetry/probes', {}, agent);
  assert.equal(httpRes.status, 200);
  assert.equal(httpRes.body.systemStatus, 'NOMINAL');

  // 2. Benchmark 1,000 IPC message dispatches
  const latencies: number[] = [];
  const iterations = 1000;

  for (let i = 0; i < iterations; i++) {
    const res = await daemon.dispatchLoopbackMessage('POLL_PROBES');
    latencies.push(res.latencyMs);
    assert.equal(res.state.systemStatus, 'NOMINAL');
  }

  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(iterations * 0.5)];
  const p99 = latencies[Math.floor(iterations * 0.99)];

  console.log(`Daemon IPC Benchmark: p50 = ${p50.toFixed(4)} ms, p99 = ${p99.toFixed(4)} ms`);
  assert(p99 < 1.5, `99th percentile round-trip latency must be < 1.5 ms, got ${p99.toFixed(4)} ms`);

  agent.destroy();
  await daemon.stop();
});

test('Milestone 6.3: Emergency Trigger Route (0.111 ms ESTOP propagation, epoch 42 -> 43)', async () => {
  const daemon = new VeklomLocalDaemon(TEST_STORAGE);
  const port = await daemon.start(0, '127.0.0.1');

  assert.equal(daemon.state.epoch, 42);

  const res = await postRequest(port, '/api/v1/estop/trigger');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ESTOP_ENGAGED');
  assert.equal(res.body.newEpoch, 43);
  assert.equal(res.body.deltaC, '0');
  assert.equal(res.body.sentinelState, 'FLASHING_CRIMSON');

  console.log(`Server ESTOP Latency: ${res.body.propagationLatencyMs.toFixed(3)} ms`);
  assert(
    res.body.propagationLatencyMs < 0.111,
    `ESTOP must trigger in < 0.111 ms, took ${res.body.propagationLatencyMs} ms`
  );

  await daemon.stop();
});

test('Milestone 6.4: Courtroom-Admissible FRE 902 ZIP Export Route', async () => {
  const daemon = new VeklomLocalDaemon(TEST_STORAGE);
  const agent = createKeepAliveAgent();
  const port = await daemon.start(0, '127.0.0.1');

  const res = await getRequest(port, '/api/v1/flight-log/certificate-zip', {}, agent);
  assert.equal(res.status, 200);
  assert.equal(res.headers['content-type'], 'application/zip');

  const zipBuf = res.body as Buffer;
  assert(zipBuf.length > 500);

  const files = readZipArchive(zipBuf);
  assert.equal(files.size, 3);
  assert(files.has('01_rfc8785_canonical_state.json'));
  assert(files.has('02_hardware_root_of_trust_attestation.json'));
  assert(files.has('03_qualified_custodian_certification.txt'));

  agent.destroy();
  await daemon.stop();
});

test('Milestone 6.5: Prometheus /metrics Endpoint (Performance Indicators, Circuit-Breakers & Auth)', async () => {
  const daemon = new VeklomLocalDaemon(TEST_STORAGE);
  const port = await daemon.start(0, '127.0.0.1');

  try {
    // 1. Generate baseline IPC, spend-clamp, ESTOP, and sabotage telemetry
    await daemon.dispatchLoopbackMessage('POLL_PROBES');
    const clamped = daemon.evaluateSpendWithTelemetry(50000); // exceeds $1,000 headroom -> trips spend_clamp
    assert.equal(clamped.allowed, false);

    const estopRes = await postRequest(port, '/api/v1/estop/trigger');
    assert.equal(estopRes.status, 200);

    const sabRes = await postRequest(port, '/api/v1/simulate/sabotage');
    assert.equal(sabRes.status, 200);

    // 2. Scrape GET /metrics
    const metricsRes = await getRequest(port, '/metrics');
    assert.equal(metricsRes.status, 200);
    assert.equal(metricsRes.headers['content-type'], 'text/plain; version=0.0.4; charset=utf-8');
    assert.equal(metricsRes.headers['cache-control'], 'no-store');

    const text = metricsRes.rawText;

    // Verify Prometheus HELP/TYPE & histogram bucket structure
    assert(text.includes('# TYPE veklom_daemon_http_request_duration_seconds histogram'));
    assert(text.includes('veklom_daemon_http_request_duration_seconds_bucket{le="+Inf"}'));
    assert(text.includes('# TYPE veklom_daemon_ipc_dispatch_duration_seconds histogram'));
    assert(text.includes('# TYPE veklom_wal_rollback_duration_seconds histogram'));

    // Verify real-time performance indicators
    assert.equal(parseMetricValue(text, 'veklom_daemon_ipc_messages_total{action="POLL_PROBES"}'), 1);
    assert((parseMetricValue(text, 'veklom_daemon_memory_rss_bytes') ?? 0) > 0);
    assert((parseMetricValue(text, 'veklom_daemon_uptime_seconds') ?? -1) >= 0);
    assert.equal(parseMetricValue(text, 'veklom_daemon_epoch'), 43);
    assert.equal(parseMetricValue(text, 'veklom_daemon_probe_latency_seconds{plane="authority_plane"}'), 0.008);

    // Verify circuit-breaker trigger counters & states
    assert.equal(parseMetricValue(text, 'veklom_circuit_breaker_triggers_total{breaker="estop"}'), 1);
    assert.equal(parseMetricValue(text, 'veklom_circuit_breaker_triggers_total{breaker="sabotage"}'), 1);
    assert.equal(parseMetricValue(text, 'veklom_circuit_breaker_triggers_total{breaker="spend_clamp"}'), 1);
    assert.equal(parseMetricValue(text, 'veklom_circuit_breaker_triggers_total{breaker="wal_reset"}'), 2);
    assert.equal(parseMetricValue(text, 'veklom_circuit_breaker_state{breaker="estop"}'), 1);
    assert.equal(parseMetricValue(text, 'veklom_circuit_breaker_state{breaker="quarantine"}'), 1);
    assert.equal(parseMetricValue(text, 'veklom_wal_rollback_duration_seconds_count'), 2);
    assert.equal(parseMetricValue(text, 'veklom_contract_revert_total'), 1);
    assert.equal(parseMetricValue(text, 'veklom_hostile_delta_c_cents'), 0);

    // Verify optional VEKLOM_METRICS_TOKEN enforcement
    process.env.VEKLOM_METRICS_TOKEN = 'test_scraper_secret_token_99';
    const unauthRes = await getRequest(port, '/metrics');
    assert.equal(unauthRes.status, 401);

    const authRes = await getRequest(port, '/metrics', {
      Authorization: 'Bearer test_scraper_secret_token_99',
    });
    assert.equal(authRes.status, 200);
    assert(authRes.rawText.includes('veklom_circuit_breaker_triggers_total{breaker="estop"} 1'));
  } finally {
    delete process.env.VEKLOM_METRICS_TOKEN;
    await daemon.stop();
  }
});

test('Milestone 6.6: RFC 6455 WebSocket Telemetry & Live Socket Connection Statistics', async () => {
  const daemon = new VeklomLocalDaemon(TEST_STORAGE);
  const port = await daemon.start(0, '127.0.0.1');

  try {
    const wsKey = randomBytes(16).toString('base64');
    const expectedAccept = createHash('sha1').update(`${wsKey}${WS_MAGIC_GUID}`).digest('base64');

    const socket = createConnection({ host: '127.0.0.1', port });

    const { receivedFrames } = await new Promise<{ receivedFrames: Array<{ opcode: number; payload: Buffer }> }>(
      (resolve, reject) => {
        let upgraded = false;
        let rawBuffer = Buffer.alloc(0);
        const collected: Array<{ opcode: number; payload: Buffer }> = [];

        socket.on('error', reject);
        socket.on('connect', () => {
          socket.write(
            'GET /ws/telemetry HTTP/1.1\r\n' +
              `Host: 127.0.0.1:${port}\r\n` +
              'Upgrade: websocket\r\n' +
              'Connection: Upgrade\r\n' +
              `Sec-WebSocket-Key: ${wsKey}\r\n` +
              'Sec-WebSocket-Version: 13\r\n\r\n'
          );
        });

        socket.on('data', (chunk) => {
          rawBuffer = Buffer.concat([rawBuffer, chunk]);
          if (!upgraded) {
            const sepIdx = rawBuffer.indexOf('\r\n\r\n');
            if (sepIdx === -1) return;
            const headerText = rawBuffer.subarray(0, sepIdx).toString('utf-8');
            assert(headerText.startsWith('HTTP/1.1 101 Switching Protocols'), `Unexpected upgrade response: ${headerText}`);
            assert(headerText.includes(`Sec-WebSocket-Accept: ${expectedAccept}`), 'Invalid Sec-WebSocket-Accept');
            upgraded = true;
            rawBuffer = rawBuffer.subarray(sepIdx + 4);
            // Send a masked client text command frame
            socket.write(buildMaskedClientFrame(0x1, Buffer.from('POLL_PROBES', 'utf-8')));
          }

          if (upgraded && rawBuffer.length > 0) {
            const frames = decodeServerFrames(rawBuffer);
            if (frames.length >= 2) {
              collected.push(...frames);
              resolve({ receivedFrames: collected });
            }
          }
        });
      }
    );

    const initMsg = JSON.parse(receivedFrames[0].payload.toString('utf-8'));
    const replyMsg = JSON.parse(receivedFrames[1].payload.toString('utf-8'));
    assert.equal(initMsg.type, 'telemetry:init');
    assert.equal(replyMsg.type, 'telemetry:update');
    assert.equal(replyMsg.action, 'POLL_PROBES');

    // Scrape /metrics while WebSocket client is actively connected
    const activeMetricsRes = await getRequest(port, '/metrics');
    assert.equal(activeMetricsRes.status, 200);
    const activeText = activeMetricsRes.rawText;

    assert.equal(parseMetricValue(activeText, 'veklom_socket_connections_active{protocol="websocket"}'), 1);
    assert.equal(parseMetricValue(activeText, 'veklom_socket_connections_total{protocol="websocket"}'), 1);
    assert((parseMetricValue(activeText, 'veklom_socket_connections_total{protocol="tcp"}') ?? 0) >= 2);
    assert.equal(parseMetricValue(activeText, 'veklom_websocket_messages_total{direction="inbound"}'), 1);
    assert((parseMetricValue(activeText, 'veklom_websocket_messages_total{direction="outbound"}') ?? 0) >= 2);
    assert((parseMetricValue(activeText, 'veklom_socket_bytes_sent_total{protocol="websocket"}') ?? 0) > 0);
    assert((parseMetricValue(activeText, 'veklom_socket_bytes_received_total{protocol="tcp"}') ?? 0) > 0);

    // Send WebSocket close frame and wait for close
    await new Promise<void>((resolve) => {
      socket.once('close', () => resolve());
      socket.write(buildMaskedClientFrame(0x8, Buffer.from([0x03, 0xe8])));
      socket.end();
    });

    // Give event loop a tick to process close
    await new Promise((r) => setTimeout(r, 20));

    // Re-scrape /metrics after WebSocket disconnects
    const closedMetricsRes = await getRequest(port, '/metrics');
    assert.equal(closedMetricsRes.status, 200);
    const closedText = closedMetricsRes.rawText;

    assert.equal(parseMetricValue(closedText, 'veklom_socket_connections_active{protocol="websocket"}'), 0);
    assert.equal(parseMetricValue(closedText, 'veklom_socket_disconnections_total{protocol="websocket"}'), 1);
    assert.equal(parseMetricValue(closedText, 'veklom_socket_errors_total{protocol="websocket"}'), 0);
  } finally {
    await daemon.stop();
  }
});
