import { InjectionToken, type Signal } from '@angular/core';

/**
 * The current page's full title, as written in the routes: `Today · Stint`.
 * The app's title strategy updates it on every navigation.
 */
export const PAGE_TITLE = new InjectionToken<Signal<string>>('PAGE_TITLE');
