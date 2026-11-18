import { Routes } from '@angular/router';
export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/scaffold-home.page').then(m => m.ScaffoldHomePage) },
  { path: '**', redirectTo: '' },
];
