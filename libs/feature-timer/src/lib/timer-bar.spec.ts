import { Component, ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Dom } from './testing/dom';
import { FakeData } from './testing/fake-data';
import { acme, entry, groups } from './testing/samples';
import { TimerBar } from './timer-bar';

@Component({ template: '' })
class Empty {}

describe('TimerBar', () => {
  let data: FakeData;
  let dom: Dom;
  const handleError = vi.fn();

  async function setup(prepare: (data: FakeData) => void = () => undefined) {
    data = new FakeData();
    data.projects.groups.set(groups);
    prepare(data);
    handleError.mockReset();
    TestBed.configureTestingModule({
      providers: [
        data.providers,
        { provide: ErrorHandler, useValue: { handleError } },
        provideRouter([
          { path: '', pathMatch: 'full', component: Empty },
          { path: 'reports', component: Empty },
        ]),
      ],
    });
    dom = new Dom(TestBed.createComponent(TimerBar));
    await dom.settle();
  }

  async function openPicker() {
    await dom.press('k', { metaKey: true }, document.body);
  }

  afterEach(() => vi.restoreAllMocks());

  describe('Start and Stop (U1)', () => {
    it('starts without a task, then stops and says at what time', async () => {
      await setup();
      await dom.click(dom.button('Start'));
      expect(data.timer.calls).toEqual([{ method: 'start' }]);

      data.timer.running.set(entry());
      data.timer.elapsed.set(2527);
      await dom.settle();
      expect(dom.text).toContain('0:42:07');
      await dom.click(dom.button('Stop'));
      expect(data.timer.calls.at(-1)).toEqual({ method: 'stop' });
      expect(dom.text).toContain('Timer stopped at 0:42:07');
    });

    it('keeps the last task after a stop', async () => {
      await setup(({ timer }) =>
        timer.running.set(entry({ taskId: 't1', projectId: 'p1' })),
      );
      expect(dom.input.value).toBe('Write proposal');
      data.timer.running.set(null);
      await dom.settle();
      expect(dom.input.value).toBe('Write proposal');
      await dom.click(dom.button('Start'));
      expect(data.timer.calls).toEqual([
        { method: 'start', next: { taskId: 't1', projectId: 'p1' } },
      ]);
    });

    it.each(['pointerdown', 'keydown'])(
      "doesn't start when the timer stopped during the press (%s)",
      async (type) => {
        await setup();
        data.timer.running.set(entry());
        await dom.settle();
        const button = dom.button('Stop');
        button.dispatchEvent(
          type === 'keydown'
            ? new KeyboardEvent(type, { key: ' ', bubbles: true })
            : new Event(type, { bubbles: true }),
        );
        data.timer.running.set(null); // an idle stop, noticed by the press
        await dom.settle();
        await dom.click(button);
        expect(data.timer.calls).toEqual([]);
        await dom.click(button);
        expect(data.timer.calls).toHaveLength(1);
      },
    );

    it('sends one command at a time', async () => {
      await setup();
      let finish = () => undefined as void;
      const start = vi
        .spyOn(data.timer, 'start')
        .mockReturnValue(new Promise((resolve) => (finish = resolve)));
      await dom.press('s', {}, document.body);
      await dom.press('s', {}, document.body);
      expect(start).toHaveBeenCalledTimes(1);
      finish();
      await dom.settle();
      await dom.press('s', {}, document.body);
      expect(start).toHaveBeenCalledTimes(2);
    });
  });

  describe('S (U2, U3)', () => {
    it('works on the page and on a focused button', async () => {
      await setup();
      await dom.press('s', {}, document.body);
      await dom.press('S', {}, dom.button('Start'));
      expect(data.timer.calls).toHaveLength(2);
    });

    it.each([
      { ctrlKey: true },
      { metaKey: true },
      { altKey: true },
      { repeat: true },
      { isComposing: true },
    ])('ignores %o', async (init) => {
      await setup();
      await dom.press('s', init, document.body);
      expect(data.timer.calls).toEqual([]);
    });

    it.each([
      '<input>',
      '<textarea></textarea>',
      '<select></select>',
      '<div contenteditable="true"><b></b></div>',
    ])('ignores typing in %s', async (html) => {
      await setup();
      const host = document.createElement('div');
      host.innerHTML = html;
      dom.root.append(host);
      await dom.press('s', {}, host.querySelector('b') ?? host.children[0]);
      expect(data.timer.calls).toEqual([]);
    });

    it('ignores the open picker, wherever the focus is', async () => {
      await setup();
      await openPicker();
      await dom.press('s', {}, document.body);
      expect(data.timer.calls).toEqual([]);
    });

    it('leaves Space to the browser', async () => {
      await setup();
      const event = await dom.press(' ', {}, document.body);
      expect(event.defaultPrevented).toBe(false);
      expect(data.timer.calls).toEqual([]);
    });
  });

  describe('picker (U4)', () => {
    it('opens with Ctrl+K or ⌘K and closes with the same keys', async () => {
      await setup();
      const event = await dom.press('k', { ctrlKey: true }, document.body);
      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(dom.input);
      expect(dom.options).toEqual([
        'No task',
        'Admin',
        'Write proposal',
        'Invoices',
      ]);
      await dom.press('k', { metaKey: true });
      expect(dom.options).toEqual([]);
    });

    it('opens on a click, and typing filters by task and project', async () => {
      await setup();
      await dom.click(dom.input);
      await dom.type('PROP');
      expect(dom.options).toEqual(['Write proposal', 'Create "PROP"']);
      expect(dom.activeOption).toBe('Write proposal');
      await dom.type('zen');
      expect(dom.options).toEqual(['Invoices', 'Create "zen"']);
    });

    it('moves with the arrows without choosing, and Enter chooses', async () => {
      await setup();
      await openPicker();
      await dom.press('ArrowDown');
      expect(dom.activeOption).toBe('Admin');
      expect(data.timer.calls).toEqual([]);
      await dom.press('Enter');
      expect(dom.options).toEqual([]);
      expect(dom.input.value).toBe('Admin');
      expect(document.activeElement).toBe(dom.input);
    });

    it('closes with Escape, restores the name and leaves the timer alone', async () => {
      await setup(({ timer }) => timer.running.set(entry({ taskId: 'g1' })));
      await openPicker();
      await dom.type('prop');
      await dom.press('Escape');
      expect(dom.options).toEqual([]);
      expect(dom.input.value).toBe('Admin');
      expect(data.timer.calls).toEqual([]);
    });

    it('changes nothing when the selected option is chosen again', async () => {
      await setup(({ timer }) => timer.running.set(entry({ taskId: 'g1' })));
      await openPicker();
      expect(dom.activeOption).toBe('Admin');
      await dom.press('Enter');
      expect(dom.options).toEqual([]);
      expect(dom.input.value).toBe('Admin');
      expect(data.timer.calls).toEqual([]);
    });

    it('stays open while typing hides the selected task', async () => {
      await setup(({ timer }) => timer.running.set(entry({ taskId: 'g1' })));
      await openPicker();
      await dom.type('prop');
      expect(dom.options).toContain('Write proposal');
    });
  });

  describe('a picked task (U1, U10)', () => {
    it('replaces the selected one while stopped, with a click', async () => {
      await setup();
      await openPicker();
      await dom.clickOption('Admin');
      await openPicker();
      await dom.clickOption('Write proposal');
      expect(dom.input.value).toBe('Write proposal');
      expect(data.timer.calls).toEqual([]);
      await dom.click(dom.button('Start'));
      expect(data.timer.calls).toEqual([
        { method: 'start', next: { taskId: 't1', projectId: 'p1' } },
      ]);
      expect(dom.text).toContain('Timer started: Write proposal');
    });

    it('switches a running entry, with its project', async () => {
      await setup(({ timer }) => timer.running.set(entry({ taskId: 'g1' })));
      await openPicker();
      await dom.clickOption('Write proposal');
      expect(data.timer.calls).toEqual([
        { method: 'switch', next: { taskId: 't1', projectId: 'p1' } },
      ]);
    });

    it('leaves the project out for a general task', async () => {
      await setup(({ timer }) =>
        timer.running.set(entry({ taskId: 't1', projectId: 'p1' })),
      );
      await openPicker();
      await dom.clickOption('Admin');
      expect(data.timer.calls).toStrictEqual([
        { method: 'switch', next: { taskId: 'g1' } },
      ]);
    });

    it('is assigned to a running entry without a task', async () => {
      await setup(({ timer }) => timer.running.set(entry()));
      await openPicker();
      await dom.clickOption('Write proposal');
      expect(data.entries.assignments).toEqual([['e1', 't1']]);
      expect(data.timer.calls).toEqual([]);
    });

    it('does nothing for "No task" while running', async () => {
      await setup(({ timer }) => timer.running.set(entry({ taskId: 'g1' })));
      await openPicker();
      await dom.clickOption('No task');
      expect(data.timer.calls).toEqual([]);
      expect(dom.input.value).toBe('Admin');
    });
  });

  describe('a new general task (U9)', () => {
    it('is created once and selected while stopped', async () => {
      await setup();
      await openPicker();
      await dom.type('  Plan week ');
      expect(dom.activeOption).toBe('Create "Plan week"');
      expect(dom.text).toContain('No tasks match "Plan week".');
      await dom.press('Enter');
      expect(data.projects.createdNames).toEqual(['Plan week']);
      expect(dom.input.value).toBe('Plan week');
    });

    it.each([
      ['assigned', {}, [], [['e1', 'new-Plan']]],
      [
        'switched to',
        { taskId: 'g1' },
        [{ method: 'switch', next: { taskId: 'new-Plan' } }],
        [],
      ],
    ])('is %s while running', async (_, running, calls, assignments) => {
      await setup(({ timer }) => timer.running.set(entry(running)));
      await openPicker();
      await dom.type('Plan');
      await dom.clickOption('Create "Plan"');
      expect(data.timer.calls).toStrictEqual(calls);
      expect(data.entries.assignments).toEqual(assignments);
    });

    it('is not offered for an existing general name, only for one in a project', async () => {
      await setup();
      await openPicker();
      await dom.type('aDMIN');
      expect(dom.options).toEqual(['Admin']);
      await dom.type('invoices');
      expect(dom.options).toEqual(['Invoices', 'Create "invoices"']);
    });
  });

  describe('before and without storage', () => {
    it('shows no reading and does nothing until ready', async () => {
      await setup(({ runtime }) => runtime.ready.set(false));
      expect(dom.button('Start').disabled).toBe(true);
      expect(dom.find('tt-task-picker').classList).toContain('invisible');
      await dom.press('s', {}, document.body);
      await openPicker();
      expect(data.timer.calls).toEqual([]);
      expect(dom.options).toEqual([]);
    });

    it('says that storage failed and disables Start', async () => {
      await setup(({ runtime }) => {
        runtime.ready.set(false);
        runtime.storageError.set(true);
      });
      expect(dom.find('[role=alert]').textContent).toContain(
        "Time can't be saved in this browser.",
      );
      expect(dom.button('Start').disabled).toBe(true);
      expect(dom.text).not.toContain('0:00:00');
    });

    it('keeps Stop usable after a failed stop', async () => {
      await setup(({ timer }) => timer.running.set(entry()));
      const stop = vi
        .spyOn(data.timer, 'stop')
        .mockRejectedValueOnce(new Error('disk full'));
      await dom.click(dom.button('Stop'));
      expect(dom.find('[role=alert]').textContent).toContain("can't be saved");
      expect(handleError).toHaveBeenCalledTimes(1);

      await dom.click(dom.button('Stop'));
      expect(stop).toHaveBeenCalledTimes(2);
      expect(dom.find('[role=alert]').textContent?.trim()).toBe('');
    });
  });

  it('links to an open away notice, except on Today', async () => {
    await setup(({ away }) =>
      away.notice.set({
        entryId: 'e1',
        action: 'stop',
        reason: 'locked',
        stoppedAt: '2026-01-15T14:00:00.000Z',
        returnedAt: null,
      }),
    );
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/reports');
    await dom.settle();
    expect(dom.find('a').textContent).toBe('You were away');
    await router.navigateByUrl('/');
    await dom.settle();
    expect(dom.all('a')).toEqual([]);
  });

  it('shows the project of the task', async () => {
    await setup(({ timer }) =>
      timer.running.set(entry({ taskId: 't1', projectId: 'p1' })),
    );
    expect(dom.text).toContain(acme.name);
  });
});
