import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Button } from './button';

@Component({
  imports: [Button],
  template: `<button type="button" class="mt-2" ttButton="strong">
    Stop
  </button>`,
})
class Host {}

describe('Button', () => {
  it('adds the variant to the classes set by the usage', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'button',
    );
    expect(button?.classList).toContain('mt-2');
    expect(button?.classList).toContain('bg-ink');
    expect(button?.classList).not.toContain('bg-signal');
  });
});
