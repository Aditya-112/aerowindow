export async function fetchJson(
  url: string,
  headers: Record<string, string> = {},
  attempts = 3,
): Promise<unknown> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    let delay = 250 * 2 ** attempt;
    try {
      const response = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        if (response.status !== 429 && response.status < 500)
          throw new Error(`Non-retryable provider status ${response.status}`);
        const retry = response.headers.get("Retry-After");
        if (retry) {
          const wait = Number.isFinite(Number(retry))
            ? Number(retry) * 1000
            : Date.parse(retry) - Date.now();
          if (wait > 8000)
            throw new Error(
              "Non-retryable provider cooldown exceeds request budget",
            );
          if (Number.isFinite(wait)) delay = Math.max(delay, wait);
        }
        throw new Error(`Provider status ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      if (attempt === attempts - 1 || String(error).includes("Non-retryable"))
        throw error;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw new Error("Provider unavailable");
}
export async function boundedMap<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  concurrency = 3,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]);
      }
    }),
  );
  return results;
}
