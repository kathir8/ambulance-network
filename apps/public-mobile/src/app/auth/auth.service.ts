import { Injectable, InjectionToken, inject, signal } from '@angular/core';

// Deploy behind a same-origin Accounts reverse proxy. No OTP or token in browser storage.
export const ACCOUNTS_API = new InjectionToken<string>('Accounts API', { providedIn: 'root', factory: () => '/api/accounts' });

/** Angular's build flag: true for `ng serve`, compiled to false (and this code removed) in production builds. */
declare const ngDevMode: boolean;
/**
 * DEVELOPMENT ONLY: no SMS is sent and any six digits are accepted, so screens can be opened without the Accounts API.
 * Delete this function and its call in post() when the OTP backend is ready.
 */
function developmentOtpReply(path: string): object {
  const after = (ms: number) => new Date(Date.now() + ms).toISOString();
  return path.endsWith('/verify')
    ? { sessionReference: 'development-otp', expiresAtUtc: after(8 * 3600000) }
    : { challengeId: 'development-otp', state: 'pending', expiresAtUtc: after(5 * 60000), resendAfterUtc: after(0) };
}
export interface OtpChallenge { challengeId: string; expiresAtUtc: string; resendAfterUtc: string; state: string; }
export class AuthFailure extends Error {
  constructor(readonly status: number, readonly code: string, readonly retryAfter = 0) { super(code); }
}
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly base = inject(ACCOUNTS_API);
  readonly phone = signal('');
  /** Number proven by OTP in this session. Memory only, cleared with the session. */
  readonly verifiedPhone = signal('');
  readonly challenge = signal<OtpChallenge | null>(null);
  readonly sessionExpiresAt = signal(0);
  private accessToken: string | null = null;
  private expiryTimer?: ReturnType<typeof setTimeout>;
  /** Where to go after sign-in. Only an existing request may replace the default. */
  intendedRoute = '/private/journey';

  authHeaders(): Record<string, string> { return this.accessToken ? { Authorization: `Bearer ${this.accessToken}` } : {}; }

  private async post(path: string, body: object): Promise<any> {
    if (typeof ngDevMode !== 'undefined' && ngDevMode) return developmentOtpReply(path);
    let response: Response;
    try {
      response = await fetch(`${this.base}/v1/auth/${path}`, {
        method: 'POST', credentials: 'same-origin', signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json', ...this.authHeaders() },
        body: JSON.stringify(body),
      });
    } catch { throw new AuthFailure(0, 'unavailable'); }
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new AuthFailure(response.status, data?.code ?? '', Number(response.headers.get('Retry-After')) || 0);
    if (!data) throw new AuthFailure(502, 'invalid_response');
    return data;
  }
  private acceptChallenge(data: OtpChallenge): void {
    if (!data.challengeId || !Number.isFinite(Date.parse(data.expiresAtUtc)) || !Number.isFinite(Date.parse(data.resendAfterUtc))) throw new AuthFailure(502, 'invalid_response');
    this.challenge.set(data);
  }
  async request(phone: string): Promise<void> {
    const data = await this.post('otp/challenges', { phoneE164: `+91${phone}`, purpose: 'private_booking' });
    this.acceptChallenge(data);
    this.phone.set(phone);
  }
  async resend(): Promise<void> {
    const challenge = this.challenge();
    if (!challenge) return;
    const data = await this.post(`otp/challenges/${encodeURIComponent(challenge.challengeId)}/resend`, {});
    this.acceptChallenge({ ...challenge, ...data });
  }
  async verify(code: string): Promise<void> {
    const challenge = this.challenge();
    if (!challenge) throw new AuthFailure(410, 'expired');
    const data = await this.post(`otp/challenges/${encodeURIComponent(challenge.challengeId)}/verify`, { code });
    const expires = Date.parse(data.expiresAtUtc);
    if (!Number.isFinite(expires) || expires <= Date.now() || !(data.accessToken || data.sessionReference)) throw new AuthFailure(502, 'invalid_response');
    this.accessToken = data.accessToken ?? null;
    this.verifiedPhone.set(this.phone());
    this.sessionExpiresAt.set(expires);
    this.clearChallenge();
    clearTimeout(this.expiryTimer);
    this.expiryTimer = setTimeout(() => this.clearSession(), Math.min(expires - Date.now(), 2147483647));
  }
  clearChallenge(): void { this.challenge.set(null); this.phone.set(''); }
  clearSession(): void { clearTimeout(this.expiryTimer); this.accessToken = null; this.verifiedPhone.set(''); this.sessionExpiresAt.set(0); }
}
