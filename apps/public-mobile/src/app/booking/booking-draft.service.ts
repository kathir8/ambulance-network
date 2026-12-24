import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';

// UI choices, not server journey-mode codes or clinical classifications.
export type JourneyType = 'road-accident' | 'home-emergency' | 'hospital-transfer' | 'scheduled-transport';
export const JOURNEY_TYPES: readonly JourneyType[] = ['road-accident', 'home-emergency', 'hospital-transfer', 'scheduled-transport'];
export type Step = 'booking-for' | 'pickup' | 'timing' | 'details' | 'hospital' | 'duty-contact' | 'transfer' | 'review';
export interface GeoPoint { lat: number; lon: number; }
export interface LocationFix { point: GeoPoint; accuracyM: number; capturedAt: number; }
export interface Hospital { hospitalId: string; name: string; address?: string; point?: GeoPoint; verified?: boolean; distanceM?: number; distanceKind?: 'STRAIGHT_LINE' | 'ROAD'; }
export interface ConfirmedPickup { point: GeoPoint | null; addressText: string; landmark: string; confirmedAtUtc: string; locationSource: string; accuracyM?: number; }
export type NeedSource = '' | 'clinician' | 'observed' | 'unsure';
export interface PatientNeed { source: NeedSource; category: '' | 'BLS' | 'ALS'; note: string; concern: string; }
export type DestinationKind = '' | 'place' | 'manual' | 'unknown';

export interface BookingDraft {
  journey: JourneyType | null;
  bookingFor: '' | 'self' | 'other' | 'hospital';
  fix: LocationFix | null; address: string; landmark: string; pickup: ConfirmedPickup | null;
  timing: '' | 'immediate' | 'scheduled'; date: string; time: string;
  situation: string; patientCount: number | null; needs: Record<number, PatientNeed>;
  destinationKind: DestinationKind; destination: Hospital | null; destinationText: string; destinationReset: boolean;
  hospital: Hospital | null; hospitalManual: boolean; hospitalName: string; ward: string; designation: string;
  dutyPhone: string; dutyName: string; dutyDepartment: string; backupPhone: string;
  acceptance: '' | 'CONFIRMED' | 'PENDING' | 'UNKNOWN'; acceptedBy: string; acceptedAt: string; acceptanceReference: string;
  noticeAccepted: boolean;
}
const EMPTY: BookingDraft = {
  journey: null, bookingFor: '', fix: null, address: '', landmark: '', pickup: null, timing: '', date: '', time: '',
  situation: '', patientCount: 1, needs: {}, destinationKind: '', destination: null, destinationText: '', destinationReset: false,
  hospital: null, hospitalManual: false, hospitalName: '', ward: '', designation: '',
  dutyPhone: '', dutyName: '', dutyDepartment: '', backupPhone: '',
  acceptance: '', acceptedBy: '', acceptedAt: '', acceptanceReference: '', noticeAccepted: false,
};
// Pickup time is local to the pickup. The pilot is India only, which has one offset and no daylight saving.
export const PICKUP_ZONE = 'Asia/Kolkata';
export const pickupInstant = (date: string, time: string): number => Date.parse(`${date}T${time}:00+05:30`);

/** Ten digits after removing +91 or a leading 0: a mobile, or a landline with its STD code. */
export function indianPhone(value: string): string | null {
  let digits = value.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[1-9]\d{9}$/.test(digits) && /^[+\d\s()-]+$/.test(value.trim()) ? digits : null;
}

/** Unsent booking, held in memory only and dropped when the session ends. */
@Injectable({ providedIn: 'root' })
export class BookingDraftService {
  private readonly auth = inject(AuthService);
  readonly data = signal<BookingDraft>(EMPTY);
  constructor() { effect(() => { if (!this.auth.sessionExpiresAt()) this.reset(); }); }

  readonly hospitalMode = computed(() => this.data().bookingFor === 'hospital');
  readonly scheduled = computed(() => this.data().journey === 'scheduled-transport' || (this.asksTiming() && this.data().timing === 'scheduled'));
  /** Accident and home emergencies are always immediate, so they never see the timing step. */
  readonly asksTiming = computed(() => this.hospitalMode() || this.data().journey === 'hospital-transfer' || this.data().journey === 'scheduled-transport');
  readonly steps = computed<Step[]>(() => this.hospitalMode()
    ? ['booking-for', 'hospital', 'duty-contact', 'timing', 'transfer', 'review']
    : ['booking-for', 'pickup', ...(this.asksTiming() ? ['timing' as const] : []), 'details', 'review']);

  patch(change: Partial<BookingDraft>): void { this.data.update(value => ({ ...value, ...change })); }
  reset(): void { this.data.set(EMPTY); }
  start(journey: JourneyType): void { if (this.data().journey !== journey) this.data.set({ ...EMPTY, journey }); }

  need(index: number): PatientNeed {
    // Extra patients start as an honest "not sure"; a category is never inferred from the count.
    return this.data().needs[index] ?? { source: index === 0 ? '' : 'unsure', category: '', note: '', concern: '' };
  }
  setNeed(index: number, change: Partial<PatientNeed>): void { this.patch({ needs: { ...this.data().needs, [index]: { ...this.need(index), ...change } } }); }
  /** Patients whose entered details would be lost if the count became `count`. */
  entriesBeyond(count: number): number {
    return Object.entries(this.data().needs).filter(([index, need]) => Number(index) >= count && (need.source !== 'unsure' || !!need.note || !!need.concern)).length;
  }
  setCount(count: number | null): void {
    const needs = count === null ? this.data().needs : Object.fromEntries(Object.entries(this.data().needs).filter(([index]) => Number(index) < count));
    this.patch({ patientCount: count, needs });
  }
  needComplete(index: number): boolean {
    const need = this.need(index);
    return need.source === 'unsure' || (need.source === 'observed' && !!need.concern.trim()) || (need.source === 'clinician' && (!!need.category || !!need.note.trim()));
  }
  needsComplete(): boolean {
    const count = this.data().patientCount;
    return !!count && Array.from({ length: count }, (_, index) => index).every(index => this.needComplete(index));
  }

  /** Any edit to the pickup withdraws its confirmation. */
  editPickup(change: Partial<Pick<BookingDraft, 'fix' | 'address' | 'landmark' | 'hospital' | 'hospitalManual' | 'hospitalName'>>): void { this.patch({ ...change, pickup: null }); }
  private lastPickup = '';
  confirmPickup(pickup: ConfirmedPickup): void {
    const identity = JSON.stringify([pickup.point, pickup.addressText]);
    // A directory hospital was suggested for the old pickup, so it must be chosen again.
    const stale = this.lastPickup !== identity && this.data().destinationKind === 'place' && !!this.data().destination;
    this.lastPickup = identity;
    this.patch({ pickup, ...(stale ? { destination: null, destinationReset: true } : {}) });
  }

  scheduleValid(): boolean { return pickupInstant(this.data().date, this.data().time) > Date.now(); }
  destinationComplete(): boolean {
    const d = this.data();
    return (d.destinationKind === 'place' && !!d.destination) || (d.destinationKind === 'manual' && d.destinationText.trim().length >= 3)
      || (d.destinationKind === 'unknown' && !this.scheduled());
  }
  complete(step: Step): boolean {
    const d = this.data();
    switch (step) {
      case 'booking-for': return !!d.bookingFor;
      case 'pickup': return !!d.pickup;
      case 'timing': return this.scheduled() ? this.scheduleValid() : d.timing === 'immediate';
      case 'details': return this.needsComplete() && this.destinationComplete();
      case 'hospital': return !!d.pickup && !!d.ward.trim();
      case 'duty-contact': return !!indianPhone(d.dutyPhone) && !!d.dutyDepartment.trim() && (!d.backupPhone.trim() || !!indianPhone(d.backupPhone));
      case 'transfer': return this.needsComplete() && this.destinationComplete() && !!d.acceptance;
      case 'review': return d.noticeAccepted;
    }
  }

  journeyMode(): string {
    const suffix = this.scheduled() ? 'SCHEDULED' : 'IMMEDIATE';
    if (this.hospitalMode()) return `HOSPITAL_ASSISTED_${suffix}`;
    switch (this.data().journey) {
      case 'road-accident': return 'IMMEDIATE_ACCIDENT';
      case 'home-emergency': return 'IMMEDIATE_HOME_EMERGENCY';
      case 'hospital-transfer': return `HOSPITAL_TRANSFER_${suffix}`;
      default: return 'SCHEDULED_TRANSPORT';
    }
  }
  private destinationBody(): object {
    const d = this.data();
    if (d.destinationKind === 'place' && d.destination) return { kind: 'KNOWN_PLACE', placeRef: d.destination.hospitalId, label: d.destination.name, ...(d.destination.point ? { point: d.destination.point } : {}) };
    return d.destinationKind === 'manual' ? { kind: 'MANUAL', label: d.destinationText.trim() } : { kind: 'UNKNOWN' };
  }
  private needBody(index: number): object {
    const need = this.need(index);
    return {
      clientNeedKey: `patient-${index + 1}`,
      requirementSource: need.source === 'clinician' ? 'CLINICIAN_PRESCRIBED' : need.source === 'observed' ? 'REQUESTER_OBSERVED' : 'UNSURE',
      ...(need.source === 'clinician' && need.category ? { category: need.category } : {}),
    };
  }
  private indexes(): number[] { return Array.from({ length: this.data().patientCount ?? 0 }, (_, index) => index); }
  private scheduleBody(): object { return this.scheduled() ? { schedule: { localDateTime: `${this.data().date}T${this.data().time}:00`, timeZone: PICKUP_ZONE } } : {}; }
  /** Price request: no names, phone numbers, notes or address text. */
  fareBody(): object {
    const pickup = this.data().pickup;
    return { journeyMode: this.journeyMode(), pickup: { point: pickup?.point, locationSource: pickup?.locationSource }, destination: this.destinationBody(), needs: this.indexes().map(index => this.needBody(index)), ...this.scheduleBody() };
  }
  submitBody(): object {
    const d = this.data();
    const pickup = d.pickup!;
    return {
      journeyMode: this.journeyMode(),
      pickup: { ...(pickup.point ? { point: pickup.point } : {}), ...(pickup.addressText ? { addressText: pickup.addressText } : {}), ...(pickup.landmark ? { landmark: pickup.landmark } : {}),
        ...(pickup.accuracyM ? { accuracyM: pickup.accuracyM } : {}), locationSource: pickup.locationSource, confirmedAtUtc: pickup.confirmedAtUtc },
      patients: this.indexes().map(index => {
        const need = this.need(index);
        const observed = [d.situation.trim(), need.source === 'observed' ? need.concern.trim() : ''].filter(Boolean).join('\n');
        return { ...this.needBody(index), ...(observed ? { observedSituation: observed } : {}), ...(need.source === 'clinician' && need.note.trim() ? { clinicianNote: need.note.trim() } : {}) };
      }),
      destination: this.destinationBody(), ...this.scheduleBody(),
      ...(this.hospitalMode() ? { hospital: {
        ...(d.hospital ? { pickupHospitalRef: d.hospital.hospitalId } : { pickupHospitalName: d.hospitalName.trim() }), wardOrGate: d.ward.trim(),
        ...(d.designation.trim() ? { creatorDesignation: d.designation.trim() } : {}),
        dutyContact: { phone: `+91${indianPhone(d.dutyPhone)}`, department: d.dutyDepartment.trim(), ...(d.dutyName.trim() ? { label: d.dutyName.trim() } : {}) },
        ...(d.backupPhone.trim() ? { backupContact: { phone: `+91${indianPhone(d.backupPhone)}` } } : {}),
        receivingAcceptance: { status: d.acceptance, source: 'CREATOR_REPORTED', ...(d.acceptance === 'CONFIRMED' ? {
          ...(d.acceptedBy.trim() ? { contact: d.acceptedBy.trim() } : {}), ...(d.acceptedAt ? { reportedAtUtc: new Date(pickupInstant(d.acceptedAt.slice(0, 10), d.acceptedAt.slice(11, 16))).toISOString() } : {}),
          ...(d.acceptanceReference.trim() ? { reference: d.acceptanceReference.trim() } : {}) } : {}) },
      } } : {}),
      contactSharingNoticeAccepted: d.noticeAccepted,
    };
  }
}
