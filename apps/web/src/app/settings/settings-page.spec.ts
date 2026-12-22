import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FakeData } from '@tt/feature-timer';
import { SettingsPage } from './settings-page';

describe('SettingsPage', () => {
  const handleError = vi.fn();

  async function setup(prepare: (data: FakeData) => void = () => undefined) {
    const data = new FakeData();
    prepare(data);
    handleError.mockReset();
    TestBed.configureTestingModule({
      providers: [
        data.providers,
        { provide: ErrorHandler, useValue: { handleError } },
      ],
    });
    const fixture = TestBed.createComponent(SettingsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const minutes = root.querySelector(
      '#idle-minutes',
    ) as HTMLInputElement | null;

    return {
      data,
      root,
      minutes: minutes as HTMLInputElement,
      settle: () => fixture.whenStable(),
      error: () =>
        root.querySelector('#idle-minutes-error')?.textContent?.trim(),
      async type(value: string) {
        if (!minutes) throw new Error('No threshold field');
        minutes.value = value;
        minutes.dispatchEvent(new Event('input'));
        await fixture.whenStable();
      },
      async leave() {
        minutes?.dispatchEvent(new Event('blur'));
        await fixture.whenStable();
      },
    };
  }

  it.each(['1', '61', '2.5', '', 'ten', '1e1'])(
    'rejects %j minutes with a message, and keeps it in the field (U6)',
    async (value) => {
      const page = await setup();
      await page.type(value);
      expect(page.error()).toBe('');
      await page.leave();
      expect(page.error()).toBe(
        'Enter a whole number from 2 to 60. Still using 10 minutes.',
      );
      expect(page.minutes.value).toBe(value);
      expect(page.minutes.getAttribute('aria-invalid')).toBe('true');
      expect(page.data.settings.settings()?.idleThresholdMinutes).toBe(10);

      await page.type('15');
      expect(page.error()).toBe('');
    },
  );

  it('saves on Enter', async () => {
    const page = await setup();
    await page.type(' 15 ');
    page.minutes.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await page.settle();
    expect(page.data.settings.settings()?.idleThresholdMinutes).toBe(15);
    expect(page.minutes.value).toBe('15');
  });

  it('says when the threshold was not saved', async () => {
    const page = await setup();
    vi.spyOn(page.data.settings, 'updateIdle').mockRejectedValue(
      new Error('no'),
    );
    await page.type('15');
    await page.leave();
    expect(page.error()).toBe("Couldn't save. Still using 10 minutes.");
    expect(handleError).toHaveBeenCalledTimes(1);
  });

  it('saves the action, and moves the choice back if that fails', async () => {
    const page = await setup();
    const radio = (value: string) =>
      page.root.querySelector(`input[value=${value}]`) as HTMLInputElement;
    radio('ask').click();
    await page.settle();
    expect(page.data.settings.settings()?.idleAction).toBe('ask');

    vi.spyOn(page.data.settings, 'updateIdle').mockRejectedValue(
      new Error('no'),
    );
    radio('stop').click();
    await page.settle();
    expect(radio('ask').checked).toBe(true);
    expect(page.root.textContent).toContain("Couldn't save. Try again.");
  });

  it.each([
    ['granted', 'On', 0],
    ['prompt', 'Off', 1],
    ['denied', 'Blocked', 0],
    ['unsupported', 'Not available', 0],
  ] as const)('idle detection %s: %s', async (capability, state, buttons) => {
    const page = await setup(({ monitor }) =>
      monitor.capability.set(capability),
    );
    expect(page.root.textContent).toContain(state);
    expect(page.root.querySelectorAll('button')).toHaveLength(buttons);
    const hint = page.root.querySelector('#idle-minutes-hint')?.textContent;
    expect(hint?.replace(/\s+/g, ' ').trim()).toBe(
      {
        granted: 'From 2 to 60 minutes.',
        prompt:
          'From 2 to 60 minutes. While idle detection is off, this only covers sleep and closing Stint.',
        denied:
          'From 2 to 60 minutes. Without idle detection, this only covers sleep and closing Stint.',
        unsupported:
          'From 2 to 60 minutes. Without idle detection, this only covers sleep and closing Stint.',
      }[capability],
    );
  });

  it('asks for the permission within the click', async () => {
    const page = await setup(({ monitor }) => monitor.capability.set('prompt'));
    page.root.querySelector('button')?.click();
    expect(page.data.monitor.permissionRequests).toBe(1);
  });

  it('explains a storage failure', async () => {
    const page = await setup(({ settings, runtime }) => {
      settings.settings.set(undefined);
      runtime.storageError.set(true);
    });
    expect(page.root.textContent).toContain("Stint can't save time here");
  });
});
