import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideDataAccess, TIMER, TimerStore } from '@tt/data-access';
import { appRoutes } from './app.routes';
import { providePageTitle } from './title-strategy';

// No zone.js: Angular is zoneless by default, change detection is driven by signals and events.
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // withComponentInputBinding: route params (e.g. /projects/:id) arrive as component inputs.
    provideRouter(appRoutes, withComponentInputBinding()),
    providePageTitle(),
    provideDataAccess(),
    { provide: TIMER, useExisting: TimerStore },
  ],
};
