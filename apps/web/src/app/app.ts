import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ThemeService } from './theme';
import { DurationPipe, Icon, type IconName } from '@tt/ui';

interface NavItem {
  readonly path: string;
  readonly label: string;
  readonly exact: boolean;
  /** Shown in the compact tab bar only. */
  readonly icon: IconName;
}

@Component({
  selector: 'tt-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, DurationPipe, Icon],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly theme = inject(ThemeService);
  protected readonly isDark = computed(() => this.theme.theme() === 'dark');

  protected readonly nav: readonly NavItem[] = [
    { path: '/', label: 'Today', exact: true, icon: 'clock' },
    { path: '/projects', label: 'Projects', exact: false, icon: 'folder' },
    { path: '/entries', label: 'Entries', exact: false, icon: 'list' },
    { path: '/reports', label: 'Reports', exact: false, icon: 'chart' },
    { path: '/settings', label: 'Settings', exact: false, icon: 'sliders' },
  ];
}
