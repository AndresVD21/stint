import '@angular/compiler';
import '@analogjs/vitest-angular/setup-snapshots';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';

setupTestBed();

// jsdom has no layout, so it leaves this out. Angular Aria's listbox needs it.
Element.prototype.scrollIntoView = () => undefined;
