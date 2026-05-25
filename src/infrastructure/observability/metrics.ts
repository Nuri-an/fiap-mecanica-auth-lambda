import { createMetricsLogger, MetricsLogger, Unit } from 'aws-embedded-metrics';
import { getLogger } from './logger';

const SERVICE_NAME = 'fiap-mecanica-auth-lambda';
const DEFAULT_NAMESPACE = process.env.METRICS_NAMESPACE ?? 'FiapMecanica/AuthLambda';
const DEFAULT_ENV = process.env.NODE_ENV ?? 'production';

interface MetricDimensions {
  route?: string;
  dependency?: string;
}

function buildDimensions(dimensions: MetricDimensions): Record<string, string> {
  const base: Record<string, string> = {
    service: SERVICE_NAME,
    env: DEFAULT_ENV,
  };

  if (dimensions.route) {
    base.route = dimensions.route;
  }

  if (dimensions.dependency) {
    base.dependency = dimensions.dependency;
  }

  return base;
}

export async function withMetrics<T>(
  dimensions: MetricDimensions,
  fn: (metrics: MetricsLogger) => Promise<T>,
): Promise<T> {
  const metrics = createMetricsLogger();
  metrics.setNamespace(DEFAULT_NAMESPACE);
  metrics.putDimensions(buildDimensions(dimensions));

  try {
    return await fn(metrics);
  } finally {
    try {
      await metrics.flush();
    } catch (err) {
      getLogger().warn({ err }, 'Failed to flush metrics');
    }
  }
}

export function recordCount(metrics: MetricsLogger, name: string, value = 1): void {
  metrics.putMetric(name, value, Unit.Count);
}

export function recordLatency(metrics: MetricsLogger, name: string, valueMs: number): void {
  metrics.putMetric(name, valueMs, Unit.Milliseconds);
}

export async function recordDbQueryLatency(durationMs: number): Promise<void> {
  await withMetrics({ dependency: 'postgres' }, async (metrics) => {
    recordLatency(metrics, 'DbQueryLatencyMs', durationMs);
  });
}

export type { MetricsLogger };
