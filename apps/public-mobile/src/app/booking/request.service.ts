import { Injectable, effect, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { ApiFailure, ApiService } from './api.service';
import { BookingDraftService } from './booking-draft.service';

export type SubmitState = 'idle' | 'sending' | 'not-sent' | 'unknown' | 'checking' | 'duplicate' | 'rejected';
interface SubmitResult { incidentId: string; bookings: { bookingId: string; status: string; clientNeedKey?: string }[]; }
interface Reconciled { state: 'COMMITTED' | 'PENDING' | 'NOT_FOUND'; result?: SubmitResult; }
const PENDING_KEY = 'ambulance.pendingRequestKey';
const OPERATION = 'CREATE_INCIDENT_REQUEST';

/**
 * One idempotency key per intended request. The key is kept until the server gives a definite answer,
 * so a double tap, retry, lost reply or app restart can never create a second booking.
 */
@Injectable({ providedIn: 'root' })
export class RequestService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly draft = inject(BookingDraftService);
  readonly state = signal<SubmitState>('idle');
  readonly rejection = signal('');
  readonly duplicateIncidentId = signal('');
  /** Random value with no personal data; the only thing persisted, so an unclear result survives a restart. */
  readonly pendingKey = signal(this.read());
  private key = '';
  private body: object | null = null;

  constructor() {
    // Sign-out drops the request details; the key stays so the journey page can still check the result.
    effect(() => { if (!this.auth.sessionExpiresAt()) { this.key = ''; this.body = null; this.state.set('idle'); } });
  }

  /** While a result is unclear, the details must not change: the same key has to mean the same request. */
  locked(): boolean { return ['sending', 'unknown', 'checking'].includes(this.state()); }

  async submit(distinctPatient = false): Promise<string | null> {
    if (this.locked() && this.state() !== 'unknown') return null;
    if (this.state() !== 'unknown' || !this.body) {
      const body = { ...this.draft.submitBody(), ...(distinctPatient ? { distinctPatientConfirmed: true } : {}) };
      if (!this.key || JSON.stringify(body) !== JSON.stringify(this.body)) this.key = crypto.randomUUID();
      this.body = body;
    }
    this.state.set('sending'); this.store(this.key);
    try {
      return this.accept(await this.api.core<SubmitResult>('POST', 'incidents/requests', this.body, { idempotencyKey: this.key }));
    } catch (error) {
      const failure = error as ApiFailure;
      if (failure.kind === 'unknown') { this.state.set('unknown'); return null; }
      this.store('');
      if (failure.kind === 'not-sent') { this.state.set('not-sent'); return null; }
      this.key = ''; this.body = null;
      if (failure.status === 409 && failure.code === 'POSSIBLE_DUPLICATE') {
        this.duplicateIncidentId.set(typeof failure.body?.existingIncidentId === 'string' ? failure.body.existingIncidentId : '');
        this.state.set('duplicate');
      } else { this.rejection.set(failure.code); this.state.set('rejected'); }
      return null;
    }
  }

  /** Ask what happened to the pending key. Never sends the booking itself. */
  async reconcile(): Promise<{ incidentId?: string; outcome: 'found' | 'pending' | 'not-found' | 'unavailable' }> {
    const key = this.pendingKey();
    if (!key) return { outcome: 'not-found' };
    const inFlow = this.state() === 'unknown';
    if (inFlow) this.state.set('checking');
    try {
      const reply = await this.api.core<Reconciled>('POST', 'requests/reconcile', { operation: OPERATION, idempotencyKey: key });
      if (reply.state === 'COMMITTED' && reply.result) return { outcome: 'found', incidentId: this.accept(reply.result) };
      if (reply.state === 'NOT_FOUND') { this.store(''); if (inFlow) this.state.set('not-sent'); return { outcome: 'not-found' }; }
      if (inFlow) this.state.set('unknown');
      return { outcome: 'pending' };
    } catch {
      if (inFlow) this.state.set('unknown');
      return { outcome: 'unavailable' };
    }
  }
  /** Clears a finished (never an unclear) attempt when the user goes back to edit. */
  settle(): void { if (!this.locked()) this.state.set('idle'); }

  private accept(result: SubmitResult): string {
    if (typeof result.incidentId !== 'string' || !result.incidentId || !Array.isArray(result.bookings) || !result.bookings.length) throw new ApiFailure('unknown', 0, 'INVALID_RESPONSE');
    this.store(''); this.key = ''; this.body = null; this.state.set('idle');
    this.draft.reset();
    return result.incidentId;
  }
  private read(): string { try { return localStorage.getItem(PENDING_KEY) ?? ''; } catch { return ''; } }
  private store(key: string): void {
    this.pendingKey.set(key);
    try { if (key) localStorage.setItem(PENDING_KEY, key); else localStorage.removeItem(PENDING_KEY); } catch { /* Kept in memory for this run. */ }
  }
}
