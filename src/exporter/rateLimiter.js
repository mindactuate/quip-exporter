// Client-side rate limiter for the Quip API.
// Quip's defaults: 50 requests per minute and 750 per hour per user.
// https://quip.com/dev/automation/documentation/current#section/Rate-Limits

export const QUIP_DEFAULT_LIMITS = [
  { max: 50, windowMs: 60 * 1000 },
  { max: 750, windowMs: 60 * 60 * 1000 },
];

export const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class RateLimiter {
  constructor({
    limits = QUIP_DEFAULT_LIMITS,
    now = () => Date.now(),
    sleep = defaultSleep,
    onWait = () => {},
  } = {}) {
    this.limits = limits;
    this.now = now;
    this.sleep = sleep;
    this.onWait = onWait;
    this.calls = []; // timestamps of recent calls, ascending
    this.blockedUntil = 0;
    this.totalCalls = 0;
    this.maxWindow = Math.max(...limits.map((l) => l.windowMs));
  }

  /** Time (ms since epoch) at which the next call is allowed. */
  nextAllowedAt() {
    const t = this.now();
    let at = Math.max(t, this.blockedUntil);
    for (const { max, windowMs } of this.limits) {
      const inWindow = this.calls.filter((c) => c > t - windowMs);
      if (inWindow.length >= max) {
        // the oldest call that has to leave the window before we may call again
        at = Math.max(at, inWindow[inWindow.length - max] + windowMs);
      }
    }
    return at;
  }

  /** Resolves as soon as one more API call is allowed, and counts it. */
  async acquire() {
    for (;;) {
      const t = this.now();
      const at = this.nextAllowedAt();
      if (at <= t) {
        this.calls.push(t);
        this.calls = this.calls.filter((c) => c > t - this.maxWindow);
        this.totalCalls++;
        return;
      }
      this.onWait(at - t, at);
      await this.sleep(at - t);
    }
  }

  /** The server told us to stop until `timestampMs`. */
  blockUntil(timestampMs) {
    this.blockedUntil = Math.max(this.blockedUntil, timestampMs);
  }
}
