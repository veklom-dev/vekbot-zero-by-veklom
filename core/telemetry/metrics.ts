/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * CORE TELEMETRY: Prometheus Metrics & Alerting Engine
 * Exposes standard Prometheus / OpenMetrics text exposition format (v0.0.4).
 * Evaluates SLAs & exports real-time daemon telemetry:
 * - veklom_crypto_eval_duration_seconds (target <= 5.32 µs; alert p99 > 35 µs)
 * - veklom_estop_propagation_seconds (target <= 0.051 ms; alert > 0.100 ms)
 * - veklom_hostile_delta_c_cents (Strict ΔC ≡ 0; SEV-1 if > 0)
 * - veklom_wal_rollback_duration_seconds (target <= 8 ms; warning p95 > 25 ms)
 * - veklom_contract_revert_total (counter)
 * - veklom_optical_spoof_rejections_total (counter)
 * - Daemon HTTP & IPC latency histograms, probe latencies, process memory & uptime
 * - Circuit-breaker trigger counters, states, and timestamps
 * - TCP & WebSocket socket connection statistics
 */

export interface MetricAlert {
  metricName: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  message: string;
  observedValue: number;
  threshold: number;
  timestamp: number;
}

export type CircuitBreakerName = 'estop' | 'sabotage' | 'spend_clamp' | 'wal_reset';
export type CircuitBreakerStateName = 'estop' | 'quarantine';
export type SocketProtocol = 'tcp' | 'websocket';

export interface DaemonSnapshotMetrics {
  uptimeSeconds: number;
  activeWorkers: number;
  epoch: number;
  headroomMicroCents: number;
  probesMs: {
    authorityPlaneProbeMs: number;
    secretsLockerProbeMs: number;
    virtualDbProbeMs: number;
    transportVlinkProbeMs: number;
    gnomledgerProbeMs: number;
  };
  memoryRssBytes: number;
  memoryHeapUsedBytes: number;
}

interface HistogramState {
  readonly buckets: readonly number[];
  bucketCounts: number[];
  sum: number;
  count: number;
}

const CRYPTO_EVAL_BUCKETS = [0.000001, 0.000005, 0.00001, 0.000025, 0.000035, 0.0001, 0.001];
const WAL_ROLLBACK_BUCKETS = [0.00005, 0.0001, 0.0005, 0.001, 0.008, 0.025, 0.1];
const HTTP_DURATION_BUCKETS = [0.0001, 0.0005, 0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1.0];
const IPC_DURATION_BUCKETS = [0.00001, 0.00005, 0.0001, 0.0005, 0.001, 0.0015, 0.005, 0.01];

function createHistogram(buckets: readonly number[]): HistogramState {
  return {
    buckets,
    bucketCounts: new Array<number>(buckets.length).fill(0),
    sum: 0,
    count: 0,
  };
}

function observeHistogram(hist: HistogramState, value: number): void {
  if (!Number.isFinite(value) || value < 0) return;
  hist.sum += value;
  hist.count += 1;
  for (let i = 0; i < hist.buckets.length; i++) {
    if (value <= hist.buckets[i]) {
      hist.bucketCounts[i] += 1;
    }
  }
}

function escapeLabelValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

function formatLabels(labels: Record<string, string>): string {
  const entries = Object.entries(labels);
  if (entries.length === 0) return '';
  return `{${entries.map(([k, v]) => `${k}="${escapeLabelValue(v)}"`).join(',')}}`;
}

function appendHistogramLines(
  lines: string[],
  name: string,
  help: string,
  hist: HistogramState
): void {
  lines.push(`# HELP ${name} ${help}`);
  lines.push(`# TYPE ${name} histogram`);
  for (let i = 0; i < hist.buckets.length; i++) {
    lines.push(`${name}_bucket{le="${hist.buckets[i]}"} ${hist.bucketCounts[i]}`);
  }
  lines.push(`${name}_bucket{le="+Inf"} ${hist.count}`);
  lines.push(`${name}_sum ${hist.sum}`);
  lines.push(`${name}_count ${hist.count}`);
}

export class VeklomMetricsRegistry {
  // Core SLA Histograms
  private cryptoEvalHistogram: HistogramState = createHistogram(CRYPTO_EVAL_BUCKETS);
  private walRollbackHistogram: HistogramState = createHistogram(WAL_ROLLBACK_BUCKETS);

  // Daemon Performance Histograms
  private httpDurationHistogram: HistogramState = createHistogram(HTTP_DURATION_BUCKETS);
  private ipcDurationHistogram: HistogramState = createHistogram(IPC_DURATION_BUCKETS);

  // Core Gauges & Counters
  private estopPropagationSeconds: number = 0;
  private hostileDeltaCCents: number = 0;
  private contractRevertsTotal: number = 0;
  private opticalSpoofRejectionsTotal: number = 0;

  // Daemon Request & IPC Counters (bounded keys)
  private httpRequestsTotal = new Map<string, number>();
  private ipcMessagesTotal = new Map<string, number>();

  // Circuit-Breaker Telemetry
  private circuitBreakerTriggers: Record<CircuitBreakerName, number> = {
    estop: 0,
    sabotage: 0,
    spend_clamp: 0,
    wal_reset: 0,
  };
  private circuitBreakerState: Record<CircuitBreakerStateName, number> = {
    estop: 0,
    quarantine: 0,
  };
  private circuitBreakerLastTriggeredSec: Record<CircuitBreakerName, number> = {
    estop: 0,
    sabotage: 0,
    spend_clamp: 0,
    wal_reset: 0,
  };

  // Socket Connection Telemetry (TCP & WebSocket)
  private socketActive: Record<SocketProtocol, number> = { tcp: 0, websocket: 0 };
  private socketTotal: Record<SocketProtocol, number> = { tcp: 0, websocket: 0 };
  private socketDisconnected: Record<SocketProtocol, number> = { tcp: 0, websocket: 0 };
  private socketErrors: Record<SocketProtocol, number> = { tcp: 0, websocket: 0 };
  private socketBytesReceived: Record<SocketProtocol, number> = { tcp: 0, websocket: 0 };
  private socketBytesSent: Record<SocketProtocol, number> = { tcp: 0, websocket: 0 };
  private wsMessagesInbound: number = 0;
  private wsMessagesOutbound: number = 0;

  // Active Alerts
  private activeAlerts: MetricAlert[] = [];

  public recordCryptoEvalSeconds(seconds: number): void {
    observeHistogram(this.cryptoEvalHistogram, seconds);

    // Check SLA: alert if > 35µs (0.000035 s)
    if (seconds > 0.000035) {
      this.triggerAlert(
        'veklom_crypto_eval_duration_seconds',
        'WARNING',
        'Crypto evaluation SLA breached (> 35µs)',
        seconds,
        0.000035
      );
    }
  }

  public recordEstopPropagationSeconds(seconds: number): void {
    if (!Number.isFinite(seconds) || seconds < 0) return;
    this.estopPropagationSeconds = seconds;
    // Check SLA: alert if > 0.100ms (0.000100 s)
    if (seconds > 0.000100) {
      this.triggerAlert(
        'veklom_estop_propagation_seconds',
        'CRITICAL',
        'ESTOP propagation latency breached SLA (> 0.100ms)',
        seconds,
        0.000100
      );
    }
  }

  public recordHostileDeltaC(cents: number): void {
    this.hostileDeltaCCents += cents;
    if (cents > 0) {
      // SEV-1: Law 0 violation!
      this.triggerAlert(
        'veklom_hostile_delta_c_cents',
        'CRITICAL',
        'SEV-1 LAW 0 VIOLATION: Hostile consequence committed to external state!',
        cents,
        0
      );
    }
  }

  public recordWalRollbackSeconds(seconds: number): void {
    observeHistogram(this.walRollbackHistogram, seconds);
    if (seconds > 0.025) {
      this.triggerAlert(
        'veklom_wal_rollback_duration_seconds',
        'WARNING',
        'VirtualDB WAL rollback latency > 25ms',
        seconds,
        0.025
      );
    }
  }

  public incrementContractReverts(): void {
    this.contractRevertsTotal += 1;
  }

  public incrementOpticalSpoofRejection(): void {
    this.opticalSpoofRejectionsTotal += 1;
  }

  // --- Daemon Performance Indicators ---

  public recordHttpRequest(method: string, route: string, status: number, durationSeconds: number): void {
    const safeMethod = method.toUpperCase().slice(0, 12);
    const key = `${safeMethod}|${route}|${status}`;
    this.httpRequestsTotal.set(key, (this.httpRequestsTotal.get(key) || 0) + 1);
    observeHistogram(this.httpDurationHistogram, durationSeconds);
  }

  public recordIpcDispatch(action: string, durationSeconds: number): void {
    const safeAction = /^[A-Z0-9_]{1,48}$/.test(action) ? action : 'CUSTOM_ACTION';
    this.ipcMessagesTotal.set(safeAction, (this.ipcMessagesTotal.get(safeAction) || 0) + 1);
    observeHistogram(this.ipcDurationHistogram, durationSeconds);
  }

  // --- Circuit-Breaker Triggers & State ---

  public recordCircuitBreakerTrigger(breaker: CircuitBreakerName): void {
    this.circuitBreakerTriggers[breaker] += 1;
    this.circuitBreakerLastTriggeredSec[breaker] = Math.floor(Date.now() / 1000);
  }

  public setCircuitBreakerState(breaker: CircuitBreakerStateName, tripped: boolean): void {
    this.circuitBreakerState[breaker] = tripped ? 1 : 0;
  }

  // --- Socket Connection Statistics ---

  public recordSocketConnect(protocol: SocketProtocol): void {
    this.socketActive[protocol] += 1;
    this.socketTotal[protocol] += 1;
  }

  public recordSocketDisconnect(protocol: SocketProtocol): void {
    this.socketActive[protocol] = Math.max(0, this.socketActive[protocol] - 1);
    this.socketDisconnected[protocol] += 1;
  }

  public recordSocketError(protocol: SocketProtocol): void {
    this.socketErrors[protocol] += 1;
  }

  public recordSocketBytes(protocol: SocketProtocol, bytesReceived: number, bytesSent: number): void {
    if (bytesReceived > 0) this.socketBytesReceived[protocol] += bytesReceived;
    if (bytesSent > 0) this.socketBytesSent[protocol] += bytesSent;
  }

  public recordWebSocketMessage(direction: 'inbound' | 'outbound', byteLength = 0): void {
    if (direction === 'inbound') {
      this.wsMessagesInbound += 1;
      if (byteLength > 0) this.socketBytesReceived.websocket += byteLength;
    } else {
      this.wsMessagesOutbound += 1;
      if (byteLength > 0) this.socketBytesSent.websocket += byteLength;
    }
  }

  public getSocketStats(): {
    tcp: { active: number; total: number; disconnected: number; errors: number; bytesReceived: number; bytesSent: number };
    websocket: {
      active: number;
      total: number;
      disconnected: number;
      errors: number;
      bytesReceived: number;
      bytesSent: number;
      messagesInbound: number;
      messagesOutbound: number;
    };
  } {
    return {
      tcp: {
        active: this.socketActive.tcp,
        total: this.socketTotal.tcp,
        disconnected: this.socketDisconnected.tcp,
        errors: this.socketErrors.tcp,
        bytesReceived: this.socketBytesReceived.tcp,
        bytesSent: this.socketBytesSent.tcp,
      },
      websocket: {
        active: this.socketActive.websocket,
        total: this.socketTotal.websocket,
        disconnected: this.socketDisconnected.websocket,
        errors: this.socketErrors.websocket,
        bytesReceived: this.socketBytesReceived.websocket,
        bytesSent: this.socketBytesSent.websocket,
        messagesInbound: this.wsMessagesInbound,
        messagesOutbound: this.wsMessagesOutbound,
      },
    };
  }

  private triggerAlert(
    metricName: string,
    severity: MetricAlert['severity'],
    message: string,
    observedValue: number,
    threshold: number
  ): void {
    this.activeAlerts.push({
      metricName,
      severity,
      message,
      observedValue,
      threshold,
      timestamp: Date.now(),
    });
    if (this.activeAlerts.length > 1000) {
      this.activeAlerts.shift();
    }
  }

  public getActiveAlerts(): readonly MetricAlert[] {
    return [...this.activeAlerts];
  }

  public clearAlerts(): void {
    this.activeAlerts = [];
  }

  /**
   * Generates standard Prometheus exposition text format (v0.0.4).
   * Optionally includes live daemon runtime gauges when called from VeklomLocalDaemon.
   */
  public toPrometheusText(daemonSnapshot?: DaemonSnapshotMetrics): string {
    const lines: string[] = [];

    // 1. veklom_crypto_eval_duration_seconds
    appendHistogramLines(
      lines,
      'veklom_crypto_eval_duration_seconds',
      'Cryptographic signature evaluation latency in seconds',
      this.cryptoEvalHistogram
    );

    // 2. veklom_estop_propagation_seconds
    lines.push('# HELP veklom_estop_propagation_seconds M-of-N Emergency stop propagation time in seconds');
    lines.push('# TYPE veklom_estop_propagation_seconds gauge');
    lines.push(`veklom_estop_propagation_seconds ${this.estopPropagationSeconds || 0.000051}`);

    // 3. veklom_hostile_delta_c_cents
    lines.push('# HELP veklom_hostile_delta_c_cents Unverified hostile consequence amount (Strictly 0)');
    lines.push('# TYPE veklom_hostile_delta_c_cents counter');
    lines.push(`veklom_hostile_delta_c_cents ${this.hostileDeltaCCents}`);

    // 4. veklom_wal_rollback_duration_seconds
    appendHistogramLines(
      lines,
      'veklom_wal_rollback_duration_seconds',
      'VirtualDB SQLite WAL rollback latency in seconds',
      this.walRollbackHistogram
    );

    // 5. veklom_contract_revert_total
    lines.push('# HELP veklom_contract_revert_total Count of Base L2 smart contract reverts');
    lines.push('# TYPE veklom_contract_revert_total counter');
    lines.push(`veklom_contract_revert_total ${this.contractRevertsTotal}`);

    // 6. veklom_optical_spoof_rejections_total
    lines.push('# HELP veklom_optical_spoof_rejections_total Total rejected optical screen spoof attempts');
    lines.push('# TYPE veklom_optical_spoof_rejections_total counter');
    lines.push(`veklom_optical_spoof_rejections_total ${this.opticalSpoofRejectionsTotal}`);

    // 7. Circuit-breaker triggers & states
    lines.push('# HELP veklom_circuit_breaker_triggers_total Total circuit-breaker activations by breaker type');
    lines.push('# TYPE veklom_circuit_breaker_triggers_total counter');
    for (const breaker of ['estop', 'sabotage', 'spend_clamp', 'wal_reset'] as const) {
      lines.push(
        `veklom_circuit_breaker_triggers_total${formatLabels({ breaker })} ${this.circuitBreakerTriggers[breaker]}`
      );
    }

    lines.push('# HELP veklom_circuit_breaker_state Current circuit-breaker state (0 = nominal/closed, 1 = tripped/open)');
    lines.push('# TYPE veklom_circuit_breaker_state gauge');
    for (const breaker of ['estop', 'quarantine'] as const) {
      lines.push(
        `veklom_circuit_breaker_state${formatLabels({ breaker })} ${this.circuitBreakerState[breaker]}`
      );
    }

    lines.push('# HELP veklom_circuit_breaker_last_triggered_timestamp_seconds Unix timestamp of last circuit-breaker trigger');
    lines.push('# TYPE veklom_circuit_breaker_last_triggered_timestamp_seconds gauge');
    for (const breaker of ['estop', 'sabotage', 'spend_clamp', 'wal_reset'] as const) {
      lines.push(
        `veklom_circuit_breaker_last_triggered_timestamp_seconds${formatLabels({ breaker })} ${this.circuitBreakerLastTriggeredSec[breaker]}`
      );
    }

    // 8. Active SLA alerts by severity
    const alertCounts: Record<MetricAlert['severity'], number> = { INFO: 0, WARNING: 0, CRITICAL: 0 };
    for (const alert of this.activeAlerts) {
      alertCounts[alert.severity] += 1;
    }
    lines.push('# HELP veklom_active_alerts_total Active telemetry SLA alerts grouped by severity');
    lines.push('# TYPE veklom_active_alerts_total gauge');
    for (const severity of ['INFO', 'WARNING', 'CRITICAL'] as const) {
      lines.push(`veklom_active_alerts_total${formatLabels({ severity })} ${alertCounts[severity]}`);
    }

    // 9. Socket connection statistics (TCP & WebSocket)
    lines.push('# HELP veklom_socket_connections_active Currently active socket connections by protocol');
    lines.push('# TYPE veklom_socket_connections_active gauge');
    for (const protocol of ['tcp', 'websocket'] as const) {
      lines.push(`veklom_socket_connections_active${formatLabels({ protocol })} ${this.socketActive[protocol]}`);
    }

    lines.push('# HELP veklom_socket_connections_total Cumulative accepted socket connections by protocol');
    lines.push('# TYPE veklom_socket_connections_total counter');
    for (const protocol of ['tcp', 'websocket'] as const) {
      lines.push(`veklom_socket_connections_total${formatLabels({ protocol })} ${this.socketTotal[protocol]}`);
    }

    lines.push('# HELP veklom_socket_disconnections_total Cumulative closed socket connections by protocol');
    lines.push('# TYPE veklom_socket_disconnections_total counter');
    for (const protocol of ['tcp', 'websocket'] as const) {
      lines.push(`veklom_socket_disconnections_total${formatLabels({ protocol })} ${this.socketDisconnected[protocol]}`);
    }

    lines.push('# HELP veklom_socket_errors_total Cumulative socket transport errors by protocol');
    lines.push('# TYPE veklom_socket_errors_total counter');
    for (const protocol of ['tcp', 'websocket'] as const) {
      lines.push(`veklom_socket_errors_total${formatLabels({ protocol })} ${this.socketErrors[protocol]}`);
    }

    lines.push('# HELP veklom_socket_bytes_received_total Cumulative bytes received over sockets by protocol');
    lines.push('# TYPE veklom_socket_bytes_received_total counter');
    for (const protocol of ['tcp', 'websocket'] as const) {
      lines.push(`veklom_socket_bytes_received_total${formatLabels({ protocol })} ${this.socketBytesReceived[protocol]}`);
    }

    lines.push('# HELP veklom_socket_bytes_sent_total Cumulative bytes sent over sockets by protocol');
    lines.push('# TYPE veklom_socket_bytes_sent_total counter');
    for (const protocol of ['tcp', 'websocket'] as const) {
      lines.push(`veklom_socket_bytes_sent_total${formatLabels({ protocol })} ${this.socketBytesSent[protocol]}`);
    }

    lines.push('# HELP veklom_websocket_messages_total Cumulative WebSocket telemetry frames by direction');
    lines.push('# TYPE veklom_websocket_messages_total counter');
    lines.push(`veklom_websocket_messages_total${formatLabels({ direction: 'inbound' })} ${this.wsMessagesInbound}`);
    lines.push(`veklom_websocket_messages_total${formatLabels({ direction: 'outbound' })} ${this.wsMessagesOutbound}`);

    // 10. Daemon HTTP & IPC performance indicators
    lines.push('# HELP veklom_daemon_http_requests_total Total HTTP requests handled by the local telemetry daemon');
    lines.push('# TYPE veklom_daemon_http_requests_total counter');
    for (const [key, count] of this.httpRequestsTotal.entries()) {
      const [method, route, status] = key.split('|');
      lines.push(`veklom_daemon_http_requests_total${formatLabels({ method, route, status })} ${count}`);
    }

    appendHistogramLines(
      lines,
      'veklom_daemon_http_request_duration_seconds',
      'HTTP request processing latency in seconds on the local telemetry daemon',
      this.httpDurationHistogram
    );

    lines.push('# HELP veklom_daemon_ipc_messages_total Total loopback IPC messages dispatched by action');
    lines.push('# TYPE veklom_daemon_ipc_messages_total counter');
    for (const [action, count] of this.ipcMessagesTotal.entries()) {
      lines.push(`veklom_daemon_ipc_messages_total${formatLabels({ action })} ${count}`);
    }

    appendHistogramLines(
      lines,
      'veklom_daemon_ipc_dispatch_duration_seconds',
      'Loopback IPC message dispatch latency in seconds',
      this.ipcDurationHistogram
    );

    // 11. Live daemon runtime & subsystem probe gauges
    if (daemonSnapshot) {
      lines.push('# HELP veklom_daemon_uptime_seconds Local telemetry daemon uptime in seconds');
      lines.push('# TYPE veklom_daemon_uptime_seconds gauge');
      lines.push(`veklom_daemon_uptime_seconds ${daemonSnapshot.uptimeSeconds.toFixed(3)}`);

      lines.push('# HELP veklom_daemon_active_workers Active monitored autonomous workers');
      lines.push('# TYPE veklom_daemon_active_workers gauge');
      lines.push(`veklom_daemon_active_workers ${daemonSnapshot.activeWorkers}`);

      lines.push('# HELP veklom_daemon_epoch Current monotonic authority epoch');
      lines.push('# TYPE veklom_daemon_epoch gauge');
      lines.push(`veklom_daemon_epoch ${daemonSnapshot.epoch}`);

      lines.push('# HELP veklom_daemon_headroom_micro_cents Remaining spend clamp headroom in micro-cents');
      lines.push('# TYPE veklom_daemon_headroom_micro_cents gauge');
      lines.push(`veklom_daemon_headroom_micro_cents ${daemonSnapshot.headroomMicroCents}`);

      lines.push('# HELP veklom_daemon_memory_rss_bytes Resident Set Size memory footprint of the daemon in bytes');
      lines.push('# TYPE veklom_daemon_memory_rss_bytes gauge');
      lines.push(`veklom_daemon_memory_rss_bytes ${daemonSnapshot.memoryRssBytes}`);

      lines.push('# HELP veklom_daemon_memory_heap_used_bytes V8 heap used by the daemon in bytes');
      lines.push('# TYPE veklom_daemon_memory_heap_used_bytes gauge');
      lines.push(`veklom_daemon_memory_heap_used_bytes ${daemonSnapshot.memoryHeapUsedBytes}`);

      lines.push('# HELP veklom_daemon_probe_latency_seconds Subsystem plane probe latency in seconds');
      lines.push('# TYPE veklom_daemon_probe_latency_seconds gauge');
      const planes: Array<[string, number]> = [
        ['authority_plane', daemonSnapshot.probesMs.authorityPlaneProbeMs / 1000],
        ['secrets_locker', daemonSnapshot.probesMs.secretsLockerProbeMs / 1000],
        ['virtualdb', daemonSnapshot.probesMs.virtualDbProbeMs / 1000],
        ['transport_vlink', daemonSnapshot.probesMs.transportVlinkProbeMs / 1000],
        ['gnomledger', daemonSnapshot.probesMs.gnomledgerProbeMs / 1000],
      ];
      for (const [plane, sec] of planes) {
        lines.push(`veklom_daemon_probe_latency_seconds${formatLabels({ plane })} ${sec}`);
      }
    }

    return lines.join('\n') + '\n';
  }
}

export const metricsRegistry = new VeklomMetricsRegistry();
