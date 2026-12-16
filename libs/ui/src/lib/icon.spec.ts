import { TestBed } from '@angular/core/testing';
import { Icon } from './icon';

describe('Icon', () => {
  function render(filled: boolean) {
    const fixture = TestBed.createComponent(Icon);
    fixture.componentRef.setInput('name', 'moon');
    fixture.componentRef.setInput('size', 20);
    fixture.componentRef.setInput('filled', filled);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('is hidden from assistive technology', () => {
    expect(render(false).getAttribute('aria-hidden')).toBe('true');
  });

  it('draws the named shape at the given size', () => {
    const svg = render(false).querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('20');
    expect(svg?.querySelector('path')).not.toBeNull();
    expect(svg?.getAttribute('fill')).toBe('none');
  });

  it('fills the shape for an "on" state', () => {
    expect(render(true).querySelector('svg')?.getAttribute('fill')).toBe(
      'currentColor',
    );
  });
});
