export class ClientRateLimiter {
  private readonly buckets = new Map<string, { tokens: number; updatedMs: number }>();
  constructor(
    private readonly maxTokens: number,
    private readonly refillPerSecond: number,
  ) {}

  allow(sessionId: string, cost = 1): boolean {
    const now = Date.now();
    const bucket = this.buckets.get(sessionId) ?? { tokens: this.maxTokens, updatedMs: now };
    const elapsed = (now - bucket.updatedMs) / 1000;
    bucket.tokens = Math.min(this.maxTokens, bucket.tokens + elapsed * this.refillPerSecond);
    bucket.updatedMs = now;
    if (bucket.tokens < cost) {
      this.buckets.set(sessionId, bucket);
      return false;
    }
    bucket.tokens -= cost;
    this.buckets.set(sessionId, bucket);
    return true;
  }

  remove(sessionId: string): void {
    this.buckets.delete(sessionId);
  }
}

const reportLimiter = new ClientRateLimiter(4, 0.15);

export function allowReport(reporterGuestId: string): boolean {
  return reportLimiter.allow(`report:${reporterGuestId}`, 1);
}