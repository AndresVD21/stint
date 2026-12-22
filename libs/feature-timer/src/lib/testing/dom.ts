import type { ComponentFixture } from '@angular/core/testing';

/** What a user does and sees, for component tests. */
export class Dom {
  readonly root: HTMLElement;

  constructor(private readonly fixture: ComponentFixture<unknown>) {
    this.root = fixture.nativeElement;
    // Focus and document-level shortcuts need the page.
    document.body.append(this.root);
  }

  async settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve));
      await this.fixture.whenStable();
    }
  }

  get text(): string {
    return (this.root.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  get input(): HTMLInputElement {
    return this.find('input');
  }

  get options(): string[] {
    return this.all('[role=option]').map((el) => el.textContent?.trim() ?? '');
  }

  get activeOption(): string | undefined {
    return this.root.querySelector('[data-active=true]')?.textContent?.trim();
  }

  get buttons(): string[] {
    return this.all('button').map((el) => nameOf(el));
  }

  all(selector: string): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>(selector)];
  }

  find<T extends HTMLElement>(selector: string): T {
    const found = this.root.querySelector<T>(selector);
    if (!found) {
      throw new Error(`No ${selector} in: ${this.root.innerHTML}`);
    }
    return found;
  }

  button(name: string): HTMLButtonElement {
    const found = this.all('button').find((el) => nameOf(el) === name);
    if (!found) {
      throw new Error(`No button "${name}", only: ${this.buttons.join(', ')}`);
    }
    return found as HTMLButtonElement;
  }

  async click(target: HTMLElement): Promise<void> {
    target.click();
    await this.settle();
  }

  async clickOption(name: string): Promise<void> {
    const option = this.all('[role=option]').find(
      (el) => el.textContent?.trim() === name,
    );
    if (!option) {
      throw new Error(`No option "${name}", only: ${this.options.join(', ')}`);
    }
    await this.click(option);
  }

  async type(text: string): Promise<void> {
    this.input.value = text;
    this.input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await this.settle();
  }

  /** Resolves to the event, to see whether its default was prevented. */
  async press(
    key: string,
    init: KeyboardEventInit = {},
    target: Element = document.activeElement ?? document.body,
  ): Promise<KeyboardEvent> {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      ...init,
    });
    target.dispatchEvent(event);
    await this.settle();
    return event;
  }
}

function nameOf(element: HTMLElement): string {
  const label = element.getAttribute('aria-label');
  if (label) {
    return label;
  }
  const copy = element.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[aria-hidden=true]').forEach((el) => el.remove());
  return (copy.textContent ?? '').trim();
}
