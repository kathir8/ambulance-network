import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AnFieldComponent, AnListOption, AnOptionListComponent } from 'ui-core';
import { injectText } from '../entry/locale.service';
import { BookingDraftService, DestinationKind } from './booking-draft.service';
import { HospitalSearchComponent } from './hospital-search.component';

/** PUB-10-01. "Not known yet" is offered only for immediate requests. */
@Component({
  selector: 'app-destination', standalone: true, imports: [AnFieldComponent, AnOptionListComponent, HospitalSearchComponent], styleUrl: './booking.scss',
  template: `<section class="card"><h2>{{ t('booking.destination.title') }}</h2>
    @if (draft.data().destinationReset && !draft.data().destination) { <p class="warning" role="status">{{ t('booking.destination.reset') }}</p> }
    <an-option-list [legend]="t('booking.destination.title')" [hideLegend]="true" [options]="options()" [value]="draft.data().destinationKind" (valueChange)="choose($event)" />
    @switch (draft.data().destinationKind) {
      @case ('place') {
        @if (draft.data().destination; as place) { <p role="status"><strong>{{ t('booking.destination.selected', { name: place.name }) }}</strong></p> }
        @for (pickup of [draft.data().pickup?.confirmedAtUtc]; track pickup) {
          <app-hospital-search [near]="draft.data().pickup?.point ?? null" [selectedId]="draft.data().destination?.hospitalId ?? ''" (chosen)="draft.patch({ destination: $event, destinationReset: false })" />
        }
        <p class="caption">{{ t('booking.destination.notAccepted') }}</p>
      }
      @case ('manual') { <an-field [label]="t('booking.destination.address')" [multiline]="true" [rows]="2" [maxLength]="300" [value]="draft.data().destinationText" (valueChange)="draft.patch({ destinationText: $event })" [error]="attempted() && !draft.destinationComplete() ? t('booking.destination.addressRequired') : ''" /> }
      @case ('unknown') { <p class="caption">{{ t('booking.destination.unknownNote') }}</p> }
    }
    @if (attempted() && !draft.destinationComplete() && draft.data().destinationKind !== 'manual') { <p class="error" role="alert">{{ t('booking.destination.required') }}</p> }
  </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DestinationComponent {
  readonly attempted = input(false);
  readonly draft = inject(BookingDraftService);
  readonly t = injectText();
  readonly options = computed<AnListOption[]>(() => [
    { value: 'place', label: this.t('booking.destination.hospital') }, { value: 'manual', label: this.t('booking.destination.manual') },
    ...(this.draft.scheduled() ? [] : [{ value: 'unknown', label: this.t('booking.destination.unknown') }]),
  ]);
  choose(kind: string): void { this.draft.patch({ destinationKind: kind as DestinationKind, destinationReset: false }); }
}
