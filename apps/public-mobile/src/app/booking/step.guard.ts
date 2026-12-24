import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { BookingDraftService, JOURNEY_TYPES, JourneyType, Step } from './booking-draft.service';
import { RequestService } from './request.service';

/** Sends a deep link or stale page to the first unfinished step, and holds the user on Review while a result is unclear. */
export const stepGuard: CanActivateFn = route => {
  const draft = inject(BookingDraftService);
  const router = inject(Router);
  const step = route.data['step'] as Step;
  if (inject(RequestService).locked()) return step === 'review' || router.createUrlTree(['/private/review']);
  if (step === 'booking-for') {
    const journey = route.queryParamMap.get('journey') as JourneyType;
    if (JOURNEY_TYPES.includes(journey)) draft.start(journey);
  }
  if (!draft.data().journey) return router.createUrlTree(['/private/journey']);
  const steps = draft.steps();
  const index = steps.indexOf(step);
  const missing = steps.slice(0, index < 0 ? undefined : index).find(previous => !draft.complete(previous));
  if (index >= 0 && !missing) return true;
  return router.createUrlTree([`/private/${missing ?? steps.at(-1)}`]);
};
