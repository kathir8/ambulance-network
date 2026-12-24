import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const privateGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.sessionExpiresAt() > Date.now()) return true;
  // A submitted request must be reachable again after signing in; unsent steps start over.
  auth.intendedRoute = state.url.startsWith('/private/request/') ? state.url : '/private/journey';
  return inject(Router).createUrlTree(['/private/session-expired']);
};
