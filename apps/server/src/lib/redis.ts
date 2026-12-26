/**
 * Lightweight Upstash Redis REST helper using native fetch (zero external dependency).
 */
export const upstashRedis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? {
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
        async command<T = unknown>(...args: Array<string | number>): Promise<T | null> {
          const res = await fetch(this.url, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${this.token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(args),
          });
          if (!res.ok) return null;
          const data = (await res.json()) as { result?: T };
          return data.result ?? null;
        },
      }
    : null;
