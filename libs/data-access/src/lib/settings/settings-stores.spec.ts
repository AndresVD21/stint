import { setupTabs } from '../testing/test-tabs';
import { defaultSettings } from '@tt/domain';

describe('SettingsStore', () => {
  const tabs = setupTabs('2026-01-15T12:00:00.000Z');

  it('is undefined while loading, then follows changes from any tab', async () => {
    const [first, second] = [tabs.open(), tabs.open()];
    expect(first.settings.settings()).toBeUndefined();
    await vi.waitFor(() =>
      expect(first.settings.settings()).toEqual(defaultSettings('UTC')),
    );
    await second.settings.updateIdle({ idleAction: 'ask' });
    await second.settings.updateIdle({ idleThresholdMinutes: 60 });
    await vi.waitFor(() =>
      expect(first.settings.settings()).toEqual({
        ...defaultSettings('UTC'),
        idleAction: 'ask',
        idleThresholdMinutes: 60,
      }),
    );
  });

  it.each([1, 61, 2.5, Number.NaN])('rejects %d minutes', async (minutes) => {
    const tab = tabs.open();
    await expect(
      tab.settings.updateIdle({
        idleThresholdMinutes: minutes,
        idleAction: 'ask',
      }),
    ).rejects.toThrow(RangeError);
    expect(await tab.database.write(({ settings }) => settings.get())).toEqual(
      defaultSettings('UTC'),
    );
  });
});

describe('HintsStore', () => {
  const tabs = setupTabs('2026-01-15T12:00:00.000Z');

  it('is undefined while loading, then remembers dismissed hints', async () => {
    const tab = tabs.open();
    expect(tab.hints.dismissed()).toBeUndefined();
    await vi.waitFor(() => expect(tab.hints.dismissed()).toEqual(new Set()));

    await tab.hints.dismiss('idle-prompt');
    await tab.hints.dismiss('idle-prompt');
    await tab.hints.dismiss('idle-unsupported');
    const reloaded = tabs.open();
    expect(reloaded.hints.dismissed()).toBeUndefined();
    await vi.waitFor(() =>
      expect(reloaded.hints.dismissed()).toEqual(
        new Set(['idle-prompt', 'idle-unsupported']),
      ),
    );
  });
});
