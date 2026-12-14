/** Independent metrics: a failed index must not erase healthy numbers. */
export async function collectMetrics<K extends string>(
  jobs: Record<K, () => Promise<number>>,
  onFailure: (key: K, error: unknown) => void,
  timeoutMs = 6000,
): Promise<Record<K, number | null>> {
  const entries = await Promise.all((Object.keys(jobs) as K[]).map(async (key) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const value = await Promise.race([
        Promise.resolve().then(jobs[key]),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(Object.assign(new Error('Metric timed out'), { code: 'TIMEOUT' })), timeoutMs);
        }),
      ]);
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Invalid aggregation result');
      return [key, value] as const;
    } catch (error) {
      onFailure(key, error);
      return [key, null] as const;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }));
  return Object.fromEntries(entries) as Record<K, number | null>;
}
