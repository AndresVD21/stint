import { Pipe, PipeTransform } from '@angular/core';

/**
 * Formats a duration in whole seconds as `h:mm:ss` (e.g. a timer display).
 * Exercise E0: see docs/exercises/E0-duration-pipe-and-settings-route.md
 */
@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  // HANDS-ON E0: implement transform. Delete the eslint-disable line below once you use `seconds`.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  transform(seconds: number | null | undefined): string {
    throw new Error('HANDS-ON E0: not implemented yet');
  }
}
