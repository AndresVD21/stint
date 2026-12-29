import { Route } from '@angular/router';
import { TimerPage } from '@tt/feature-timer';

// Pages are lazy-loaded: each feature library becomes its own JS chunk. Today is not,
// because the shell already loads the same library for the timer bar.
export const appRoutes: Route[] = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Today · Stint',
    component: TimerPage,
  },
  {
    path: 'projects',
    title: 'Projects · Stint',
    loadComponent: () =>
      import('@tt/feature-projects').then((m) => m.ProjectsPage),
  },
  {
    path: 'entries',
    title: 'Entries · Stint',
    loadComponent: () =>
      import('@tt/feature-entries').then((m) => m.EntriesPage),
  },
  {
    path: 'reports',
    title: 'Reports · Stint',
    loadComponent: () =>
      import('@tt/feature-reports').then((m) => m.ReportsPage),
  },
  {
    path: 'settings',
    title: 'Settings · Stint',
    loadComponent: () =>
      import('./settings/settings-page').then((m) => m.SettingsPage),
  },
  { path: '**', redirectTo: '' },
];
