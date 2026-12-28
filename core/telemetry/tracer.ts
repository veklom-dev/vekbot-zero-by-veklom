/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * CORE TELEMETRY: OpenTelemetry-Compatible Distributed Tracing Engine
 * Traces the lifecycle of agent requests through the Six-Stage Execution Topology:
 * - Span 1: cappo.need_evaluation
 * - Span 2: lockerphycer.secret_resolution
 * - Span 3: cappo.lease_burn
 * - Span 4: virtualdb.wal_interception
 * - Span 5: sink.execution
 * - Span 6: gnomledger.evidence_commit
 */

import { randomBytes } from 'node:crypto';

export interface TraceSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  startTimeUs: number;
  endTimeUs?: number;
  durationUs?: number;
  status: 'OK' | 'ERROR';
  attributes: Record<string, string | number | boolean>;
}

export class VeklomTracer {
  private activeSpans = new Map<string, TraceSpan>();
  private completedSpans: TraceSpan[] = [];
  private maxCompletedSpans = 2000;

  public startTrace(rootName = 'veklom.agent_request'): { traceId: string; rootSpan: TraceSpan } {
    const traceId = randomBytes(16).toString('hex');
    const spanId = randomBytes(8).toString('hex');
    const startTimeUs = performance.now() * 1000;

    const rootSpan: TraceSpan = {
      traceId,
      spanId,
      name: rootName,
      startTimeUs,
      status: 'OK',
      attributes: {
        'service.name': 'veklom-consequence-fabric',
        'host.architecture': 'local-sovereign',
      },
    };

    this.activeSpans.set(spanId, rootSpan);
    return { traceId, rootSpan };
  }

  public startSpan(traceId: string, name: string, parentSpanId?: string): TraceSpan {
    const spanId = randomBytes(8).toString('hex');
    const startTimeUs = performance.now() * 1000;

    const span: TraceSpan = {
      traceId,
      spanId,
      parentSpanId,
      name,
      startTimeUs,
      status: 'OK',
      attributes: {},
    };

    this.activeSpans.set(spanId, span);
    return span;
  }

  public endSpan(spanId: string, status: 'OK' | 'ERROR' = 'OK', extraAttrs: Record<string, string | number | boolean> = {}): TraceSpan {
    const span = this.activeSpans.get(spanId);
    if (!span) {
      throw new Error(`SPAN_NOT_FOUND: Trace span ${spanId} does not exist or has already ended`);
    }

    const endTimeUs = performance.now() * 1000;
    span.endTimeUs = endTimeUs;
    span.durationUs = endTimeUs - span.startTimeUs;
    span.status = status;
    span.attributes = { ...span.attributes, ...extraAttrs };

    this.activeSpans.delete(spanId);

    if (this.completedSpans.length >= this.maxCompletedSpans) {
      this.completedSpans.shift();
    }
    this.completedSpans.push(span);

    return span;
  }

  public getCompletedSpans(): readonly TraceSpan[] {
    return [...this.completedSpans];
  }

  public clear(): void {
    this.activeSpans.clear();
    this.completedSpans = [];
  }
}

export const tracer = new VeklomTracer();
