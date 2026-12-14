import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

export type Theme = 'light' | 'dark';
const STORAGE_KEY = 'tt-theme';

/** Light/dark theme. index.html applies the saved theme before Angular boots, to avoid a flash. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly _theme = signal<Theme>(this.readInitial());

  /** Read-only view for templates; change it with toggle(). */
  readonly theme = this._theme.asReadonly();

  toggle(): void {
    const next: Theme = this._theme() === 'dark' ? 'light' : 'dark';
    this._theme.set(next);
    this.document.documentElement.dataset['theme'] = next;
    localStorage.setItem(STORAGE_KEY, next);
  }

  private readInitial(): Theme {
    return this.document.documentElement.dataset['theme'] === 'dark'
      ? 'dark'
      : 'light';
  }
}
