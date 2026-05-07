/**
 * Simple metrics collector (D-15).
 * En producción esto podría enviar a Prometheus, InfluxDB o un Action Log consolidado.
 */

export interface Metric {
  reqId?: string;
  endpoint: string;
  method: string;
  status: number;
  durationMs: number;
  userId?: string;
  locationId?: string;
}

export async function recordMetric(metric: Metric): Promise<void> {
  // Por ahora solo logueamos en modo debug si es necesario,
  // o guardamos en una estructura en memoria para el dashboard de admin.
  // console.debug("[METRIC]", metric.endpoint, metric.durationMs + "ms");
  
  // TODO: Persistir en DB si se requiere histórico de performance por usuario
  return Promise.resolve();
}
