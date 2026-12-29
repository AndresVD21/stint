import { inject, Injectable, signal, type Provider } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { TitleStrategy, type RouterStateSnapshot } from '@angular/router';
import { PAGE_TITLE } from './page-title';

/** Puts the route's title in `PAGE_TITLE` and in the browser tab. */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly browserTitle = inject(Title);
  private readonly current = signal('Stint');

  readonly title = this.current.asReadonly();

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const title = this.buildTitle(snapshot) ?? 'Stint';
    // Unchanged (a link to the same page): the tab may show more than this, such as the time.
    if (title !== this.current()) {
      this.current.set(title);
      this.browserTitle.setTitle(title);
    }
  }
}

export function providePageTitle(): Provider[] {
  return [
    { provide: TitleStrategy, useExisting: PageTitleStrategy },
    {
      provide: PAGE_TITLE,
      useFactory: () => inject(PageTitleStrategy).title,
    },
  ];
}
