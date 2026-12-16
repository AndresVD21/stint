import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ThemeService } from './theme';
import { DurationPipe } from '@tt/ui';

interface NavItem {
  readonly path: string;
  readonly label: string;
  readonly exact: boolean;
}

@Component({
  selector: 'tt-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, DurationPipe],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly theme = inject(ThemeService);

  protected readonly nav: readonly NavItem[] = [
    { path: '/', label: 'Today', exact: true },
    { path: '/projects', label: 'Projects', exact: false },
    { path: '/entries', label: 'Entries', exact: false },
    { path: '/reports', label: 'Reports', exact: false },
    { path: '/settings', label: 'Settings', exact: false },
  ];
}
