interface LoginAttempt {
    count: number;
    firstAttemptAt: number;
    emailAttempts: Map<string, number>;
}

export class LoginRateLimiter {
    private readonly attempts = new Map<string, LoginAttempt>();

    constructor(
        private readonly maximumTrackedClients = 10_000,
        private readonly windowMs = 15 * 60 * 1000,
        private readonly maximumAttempts = 5
    ) {}

    get size(): number {
        return this.attempts.size;
    }

    get trackedEmailKeys(): number {
        let count = 0;
        for (const attempt of this.attempts.values()) {
            count += attempt.emailAttempts.size;
        }
        return count;
    }

    isLimited(clientKey: string, now = Date.now()): boolean {
        this.removeExpired(now);

        const attempt = this.attempts.get(clientKey);
        if (attempt) {
            return attempt.count >= this.maximumAttempts;
        }

        return this.attempts.size >= this.maximumTrackedClients;
    }

    recordFailure(
        clientKey: string,
        emailKey: string,
        now = Date.now()
    ): void {
        this.removeExpired(now);

        const attempt = this.attempts.get(clientKey);
        if (attempt) {
            if (attempt.count >= this.maximumAttempts) {
                return;
            }
            attempt.count += 1;
            attempt.emailAttempts.set(
                emailKey,
                (attempt.emailAttempts.get(emailKey) ?? 0) + 1
            );
            return;
        }

        if (this.attempts.size >= this.maximumTrackedClients) {
            return;
        }

        this.attempts.set(clientKey, {
            count: 1,
            firstAttemptAt: now,
            emailAttempts: new Map([[emailKey, 1]]),
        });
    }

    clear(clientKey: string, emailKey: string): void {
        const attempt = this.attempts.get(clientKey);
        const emailAttemptCount = attempt?.emailAttempts.get(emailKey);
        if (!attempt || emailAttemptCount === undefined) {
            return;
        }

        attempt.count -= emailAttemptCount;
        attempt.emailAttempts.delete(emailKey);
        if (attempt.count === 0) {
            this.attempts.delete(clientKey);
        }
    }

    private removeExpired(now: number): void {
        for (const [clientKey, attempt] of this.attempts) {
            if (now - attempt.firstAttemptAt < this.windowMs) {
                break;
            }
            this.attempts.delete(clientKey);
        }
    }
}
