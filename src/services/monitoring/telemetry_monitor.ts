/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * TelemetryMonitor: Comprehensive Error Tracking & APM Solution
 * Sentry & Datadog compatible architecture for local-first & enterprise observability.
 * Captures uncaught exceptions, unhandled rejections, performance regressions,
 * and high-priority security events.
 */

export type AlertSeverity = 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';

export interface Breadcrumb {
  timestamp: number;
  category: string;
  message: string;
  level: AlertSeverity;
  data?: Record<string, any>;
}

export interface TrackedErrorEvent {
  id: string;
  timestamp: number;
  title: string;
  message: string;
  stack?: string;
  severity: AlertSeverity;
  category: 'UNCAUGHT_EXCEPTION' | 'UNHANDLED_REJECTION' | 'PERFORMANCE_SPIKE' | 'SECURITY_INVARIANT' | 'SYSTEM_HALT';
  breadcrumbs: Breadcrumb[];
  metadata: {
    url: string;
    userAgent: string;
    memory?: {
      usedJSHeapSize?: number;
      totalJSHeapSize?: number;
    };
    deltaC?: string;
    epoch?: number;
  };
  resolved: boolean;
}

type ErrorListener = (event: TrackedErrorEvent) => void;

export class TelemetryMonitor {
  private static instance: TelemetryMonitor;
  private breadcrumbs: Breadcrumb[] = [];
  private events: TrackedErrorEvent[] = [];
  private listeners: ErrorListener[] = [];
  private maxBreadcrumbs: number = 50;
  private maxEvents: number = 100;
  private isInitialized: boolean = false;

  private constructor() {
    this.addBreadcrumb('system', 'TelemetryMonitor subsystem instantiated', 'INFO');
  }

  public static getInstance(): TelemetryMonitor {
    if (!TelemetryMonitor.instance) {
      TelemetryMonitor.instance = new TelemetryMonitor();
    }
    return TelemetryMonitor.instance;
  }

  public init(): void {
    if (this.isInitialized || typeof window === 'undefined') return;

    // 1. Global uncaught exception listener
    window.addEventListener('error', (event: ErrorEvent) => {
      this.captureException(event.error || new Error(event.message), 'CRITICAL', 'UNCAUGHT_EXCEPTION', {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
    });

    // 2. Global unhandled promise rejection listener
    window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const error = reason instanceof Error ? reason : new Error(String(reason));
      this.captureException(error, 'ERROR', 'UNHANDLED_REJECTION', {
        rawReason: String(reason),
      });
    });

    // 3. Performance observer for long tasks (>50ms)
    try {
      if ('PerformanceObserver' in window && PerformanceObserver.supportedEntryTypes?.includes('longtask')) {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.duration > 100) {
              this.recordPerformanceSpike(entry.name, entry.duration);
            }
          }
        });
        observer.observe({ entryTypes: ['longtask'] });
      }
    } catch {
      // Longtask observer not supported or restricted in iframe
    }

    this.isInitialized = true;
    this.addBreadcrumb('system', 'Global error handlers & APM observers registered', 'INFO');
  }

  public addBreadcrumb(category: string, message: string, level: AlertSeverity = 'INFO', data?: Record<string, any>): void {
    const crumb: Breadcrumb = {
      timestamp: Date.now(),
      category,
      message,
      level,
      data,
    };
    this.breadcrumbs.push(crumb);
    if (this.breadcrumbs.length > this.maxBreadcrumbs) {
      this.breadcrumbs.shift();
    }
  }

  public captureException(
    error: Error | string,
    severity: AlertSeverity = 'ERROR',
    category: TrackedErrorEvent['category'] = 'UNCAUGHT_EXCEPTION',
    extra?: Record<string, any>
  ): TrackedErrorEvent {
    const errObj = typeof error === 'string' ? new Error(error) : error;
    const eventId = `err_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    
    // Extract performance memory if supported
    const memory = (typeof performance !== 'undefined' && (performance as any).memory)
      ? {
          usedJSHeapSize: (performance as any).memory.usedJSHeapSize,
          totalJSHeapSize: (performance as any).memory.totalJSHeapSize,
        }
      : undefined;

    const event: TrackedErrorEvent = {
      id: eventId,
      timestamp: Date.now(),
      title: errObj.name || 'Error',
      message: errObj.message || String(errObj),
      stack: errObj.stack,
      severity,
      category,
      breadcrumbs: [...this.breadcrumbs],
      metadata: {
        url: typeof window !== 'undefined' ? window.location.href : '',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        memory,
        ...extra,
      },
      resolved: false,
    };

    this.events.unshift(event);
    if (this.events.length > this.maxEvents) {
      this.events.pop();
    }

    // Add crumb of the error itself
    this.addBreadcrumb('error', `${event.title}: ${event.message}`, severity);

    // Notify listeners (e.g. UI alerts, logger)
    this.notifyListeners(event);

    return event;
  }

  public recordPerformanceSpike(metricName: string, durationMs: number): void {
    this.addBreadcrumb('performance', `Latency spike in ${metricName}: ${durationMs.toFixed(2)}ms`, 'WARNING', {
      durationMs,
    });

    if (durationMs > 250) {
      this.captureException(
        new Error(`Performance budget exceeded in ${metricName} (${durationMs.toFixed(1)}ms > 250ms SLA)`),
        'WARNING',
        'PERFORMANCE_SPIKE',
        { durationMs, metricName }
      );
    }
  }

  public subscribe(listener: ErrorListener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners(event: TrackedErrorEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Prevent recursive errors inside listener
      }
    }
  }

  public getRecentEvents(): TrackedErrorEvent[] {
    return [...this.events];
  }

  public clearEvents(): void {
    this.events = [];
  }
}

export const telemetryMonitor = TelemetryMonitor.getInstance();
