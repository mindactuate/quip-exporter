import { defaultSleep } from "./rateLimiter";

export class QuipApiError extends Error {
  constructor(message, status, path) {
    super(message);
    this.name = "QuipApiError";
    this.status = status;
    this.path = path;
  }
}

const RATE_LIMIT_STATUSES = new Set([429, 503]);
const MAX_RATE_LIMIT_RETRIES = 10;
const MAX_ERROR_RETRIES = 4;

/** Quip sends "UTC timestamps"; accept seconds or milliseconds. */
function parseTimestamp(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) {
    return null;
  }
  return n < 1e12 ? n * 1000 : n;
}

function parseSeconds(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n * 1000 : null;
}

/**
 * Minimal Quip API client: authorization, rate limiting and retries.
 * All requests are sequential; callers simply `await` them.
 */
export class QuipClient {
  constructor({
    token,
    limiter,
    buildUrl,
    fetchImpl = (...args) => globalThis.fetch(...args),
    sleep = defaultSleep,
    now = () => Date.now(),
    log = () => {},
  }) {
    this.token = token;
    this.limiter = limiter;
    this.buildUrl = buildUrl; // (path like "1/users/current") => full URL
    this.fetch = fetchImpl;
    this.sleep = sleep;
    this.now = now;
    this.log = log;
    this.requestMs = 0;
    this.requestCount = 0;
  }

  get totalCalls() {
    return this.limiter.totalCalls;
  }

  /** Average duration of one request (without rate limit waits). */
  get averageLatencyMs() {
    return this.requestCount ? this.requestMs / this.requestCount : 0;
  }

  _applyRateLimitHeaders(headers) {
    // These headers are only readable if the CORS proxy exposes them.
    const remaining = headers.get("X-Ratelimit-Remaining");
    const reset = parseTimestamp(headers.get("X-Ratelimit-Reset"));
    if (remaining !== null && Number(remaining) <= 0 && reset) {
      this.limiter.blockUntil(reset);
    }
    const companyRemaining = headers.get("X-Company-RateLimit-Remaining");
    const companyReset = parseTimestamp(headers.get("X-Company-RateLimit-Reset"));
    if (companyRemaining !== null && Number(companyRemaining) <= 0 && companyReset) {
      this.limiter.blockUntil(companyReset);
    }
  }

  _rateLimitWaitMs(headers, attempt) {
    const fromHeaders =
      parseSeconds(headers.get("Retry-After")) ??
      parseSeconds(headers.get("X-Company-Retry-After")) ??
      (() => {
        const reset = parseTimestamp(headers.get("X-Ratelimit-Reset"));
        return reset ? reset - this.now() : null;
      })();
    if (fromHeaders !== null && fromHeaders > 0) {
      return fromHeaders + 1000;
    }
    // no usable header: 1, 2, 4, 8, 15, 15, ... minutes
    return Math.min(60 * 1000 * 2 ** attempt, 15 * 60 * 1000);
  }

  /**
   * @param {string} path API path without host, e.g. "1/folders/abc"
   * @param {object} [options]
   * @param {"json"|"binary"} [options.as]
   * @returns {Promise<any>} parsed JSON, or {data: ArrayBuffer, contentType}
   */
  async request(path, { as = "json" } = {}) {
    let rateLimitRetries = 0;
    let errorRetries = 0;
    for (;;) {
      await this.limiter.acquire();
      let res;
      const started = this.now();
      try {
        res = await this.fetch(this.buildUrl(path), {
          headers: { Authorization: `Bearer ${this.token}` },
        });
        this.requestMs += this.now() - started;
        this.requestCount++;
      } catch (err) {
        if (errorRetries >= MAX_ERROR_RETRIES) {
          throw new QuipApiError(`Network error for ${path}: ${err.message}`, 0, path);
        }
        const wait = 5000 * 2 ** errorRetries++;
        this.log(`Network error for ${path}, retrying in ${Math.round(wait / 1000)} s`);
        await this.sleep(wait);
        continue;
      }

      this._applyRateLimitHeaders(res.headers);

      if (res.ok) {
        if (as === "binary") {
          return {
            data: await res.arrayBuffer(),
            contentType: res.headers.get("Content-Type") || "",
          };
        }
        return res.json();
      }

      if (RATE_LIMIT_STATUSES.has(res.status) && rateLimitRetries < MAX_RATE_LIMIT_RETRIES) {
        const wait = this._rateLimitWaitMs(res.headers, rateLimitRetries++);
        this.limiter.blockUntil(this.now() + wait);
        this.log(
          `Quip rate limit reached (HTTP ${res.status}). Waiting until ${new Date(
            this.now() + wait
          ).toLocaleTimeString()} before retrying.`
        );
        continue; // acquire() does the waiting
      }

      if (res.status >= 500 && errorRetries < MAX_ERROR_RETRIES) {
        const wait = 5000 * 2 ** errorRetries++;
        this.log(`Quip server error (HTTP ${res.status}) for ${path}, retrying in ${Math.round(wait / 1000)} s`);
        await this.sleep(wait);
        continue;
      }

      let detail = "";
      try {
        const body = await res.json();
        detail = body.error_description || body.error || "";
      } catch {
        // body is not JSON
      }
      throw new QuipApiError(
        `HTTP ${res.status} for ${path}${detail ? `: ${detail}` : ""}`,
        res.status,
        path
      );
    }
  }
}
