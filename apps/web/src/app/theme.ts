import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

export type Theme = 'light' | 'dark';
const STORAGE_KEY = 'tt-theme';

/**
 * Light/dark theme. Follows the OS appearance until the user picks one with
 * toggle(); the choice is then saved and wins. index.html applies the theme
 * before Angular boots, to avoid a flash.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly _theme = signal<Theme>(this.readInitial());

  /** Read-only view for templates; change it with toggle(). */
  readonly theme = this._theme.asReadonly();

  constructor() {
    this.followSystemUntilChosen();
  }

  toggle(): void {
    const next: Theme = this._theme() === 'dark' ? 'light' : 'dark';
    this.apply(next);
    localStorage.setItem(STORAGE_KEY, next);
  }

  private apply(theme: Theme): void {
    this._theme.set(theme);
    this.document.documentElement.dataset['theme'] = theme;
  }

  private followSystemUntilChosen(): void {
    const media = this.document.defaultView?.matchMedia?.(
      '(prefers-color-scheme: dark)',
    );
    media?.addEventListener('change', (event) => {
      if (localStorage.getItem(STORAGE_KEY) === null) {
        this.apply(event.matches ? 'dark' : 'light');
      }
    });
  }

  private readInitial(): Theme {
    return this.document.documentElement.dataset['theme'] === 'dark'
      ? 'dark'
      : 'light';
  }
}
