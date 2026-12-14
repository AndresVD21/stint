import { Route } from '@angular/router';

// Every page is lazy-loaded: each feature library becomes its own JS chunk.
export const appRoutes: Route[] = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Today · Time Tracker',
    loadComponent: () => import('@tt/feature-timer').then((m) => m.TimerPage),
  },
  {
    path: 'projects',
    title: 'Projects · Time Tracker',
    loadComponent: () =>
      import('@tt/feature-projects').then((m) => m.ProjectsPage),
  },
  {
    path: 'entries',
    title: 'Entries · Time Tracker',
    loadComponent: () =>
      import('@tt/feature-entries').then((m) => m.EntriesPage),
  },
  {
    path: 'reports',
    title: 'Reports · Time Tracker',
    loadComponent: () =>
      import('@tt/feature-reports').then((m) => m.ReportsPage),
  },
  // HANDS-ON E0 — add the lazy /settings route here
  { path: '**', redirectTo: '' },
];
