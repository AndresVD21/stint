import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyState } from '@tt/ui';

@Component({
  selector: 'tt-projects-page',
  imports: [EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="text-2xl font-semibold tracking-tight">Projects</h1>
    <tt-empty-state class="mt-6" heading="No projects yet"
      >Create a project, set its hourly rate and add tasks. Arrives in Phase
      3.</tt-empty-state
    >
  `,
})
export class ProjectsPage {}
