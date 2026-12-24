import { Injectable, InjectionToken, inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';

// Same-origin reverse-proxy prefixes, matching the existing Accounts adapter.
export const COORDINATION_API = new InjectionToken<string>('Coordination API', { providedIn: 'root', factory: () => '/api/coordination' });
export const REGISTRY_API = new InjectionToken<string>('Registry API', { providedIn: 'root', factory: () => '/api/registry' });

/**
 * not-sent: the request certainly never left the phone.
 * unknown:  it may have reached the server (timeout, dropped connection, 5xx or unreadable reply).
 * rejected: the server answered and refused it.
 */
export type FailureKind = 'not-sent' | 'unknown' | 'rejected';
export class ApiFailure extends Error {
  constructor(readonly kind: FailureKind, readonly status = 0, readonly code = '', readonly body: any = null) { super(code || kind); }
}
interface CallOptions { idempotencyKey?: string; signal?: AbortSignal; }

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly auth = inject(AuthService);
  private readonly coordination = inject(COORDINATION_API);
  private readonly registry = inject(REGISTRY_API);

  core<T>(method: 'GET' | 'POST', path: string, body?: object, options?: CallOptions): Promise<T> { return this.call(this.coordination, method, path, body, options); }
  directory<T>(method: 'GET' | 'POST', path: string, body?: object, options?: CallOptions): Promise<T> { return this.call(this.registry, method, path, body, options); }

  private async call<T>(base: string, method: string, path: string, body?: object, options: CallOptions = {}): Promise<T> {
    if (navigator.onLine === false) throw new ApiFailure('not-sent');
    const timeout = AbortSignal.timeout(20000);
    let response: Response;
    let data: any;
    try {
      response = await fetch(`${base}/v1/${path}`, {
        method, credentials: 'same-origin', cache: 'no-store',
        signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
        headers: {
          ...(body ? { 'Content-Type': 'application/json' } : {}), ...this.auth.authHeaders(),
          ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      data = await response.json().catch(() => null);
    } catch { throw new ApiFailure('unknown'); }
    if (response.status === 401) this.auth.clearSession();
    if (response.status >= 500) throw new ApiFailure('unknown', response.status, data?.code);
    if (!response.ok) throw new ApiFailure('rejected', response.status, data?.code, data);
    if (data === null || typeof data !== 'object') throw new ApiFailure('unknown', response.status, 'INVALID_RESPONSE');
    return data as T;
  }
}
