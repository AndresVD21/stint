import { Pipe, PipeTransform } from '@angular/core';

/**
 * Formats a duration in whole seconds as `h:mm:ss` (e.g. a timer display).
 * Exercise E0: see docs/exercises/E0-duration-pipe-and-settings-route.md
 */
@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(seconds: number | null | undefined): string {
    if (seconds == null || Number.isNaN(seconds) || !Number.isFinite(seconds)) {
      return '';
    }
    if (seconds < 0) {
      return '0:00:00';
    }
    const hours = seconds / 60 / 60;
    const minutes = Math.floor(seconds / 60) % 60;
    const secondsFixed = Math.floor(seconds % 60);
    const hoursFixed = Math.floor(hours);

    return `${hoursFixed}:${String(minutes).padStart(2, '0')}:${String(secondsFixed).padStart(2, '0')}`;
  }
}
