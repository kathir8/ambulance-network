import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const privateGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.sessionExpiresAt() > Date.now() || inject(Router).createUrlTree(['/private/session-expired']);
};
