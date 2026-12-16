import { Route } from '@angular/router';

// Every page is lazy-loaded: each feature library becomes its own JS chunk.
export const appRoutes: Route[] = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Today · Stint',
    loadComponent: () => import('@tt/feature-timer').then((m) => m.TimerPage),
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
