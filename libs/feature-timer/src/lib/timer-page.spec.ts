import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { AwayNotice, TodayRow } from '@tt/data-access';
import { defaultSettings } from '@tt/domain';
import { Dom } from './testing/dom';
import { FakeData } from './testing/fake-data';
import { acme, admin, entry, groups, proposal } from './testing/samples';
import { TimerPage } from './timer-page';

const assignedRow: TodayRow = {
  entry: entry({
    id: 'a',
    taskId: 't1',
    projectId: 'p1',
    start: '2026-01-15T09:05:00.000Z',
    end: '2026-01-15T10:47:00.000Z',
    stopReason: 'locked',
  }),
  seconds: 6120,
  project: acme,
  task: proposal,
};
const generalRow: TodayRow = {
  entry: entry({
    id: 'b',
    taskId: 'g1',
    start: '2026-01-14T23:30:00.000Z',
    end: '2026-01-15T00:20:00.000Z',
    stopReason: 'manual',
  }),
  seconds: 1200,
  task: admin,
};
const unassignedRow: TodayRow = {
  entry: entry({
    id: 'c',
    start: '2026-01-15T11:00:00.000Z',
    end: '2026-01-15T11:30:00.000Z',
    stopReason: 'manual',
  }),
  seconds: 1800,
};
const notice: AwayNotice = {
  entryId: 'a',
  action: 'stop',
  reason: 'locked',
  stoppedAt: '2026-01-15T14:00:00.000Z',
  returnedAt: '2026-01-15T14:47:30.000Z',
};

describe('TimerPage', () => {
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
      ],
    });
    dom = new Dom(TestBed.createComponent(TimerPage));
    await dom.settle();
  }

  afterEach(() => vi.restoreAllMocks());

  describe('states', () => {
    it('is empty without entries', async () => {
      await setup();
      expect(dom.text).toContain('Nothing tracked today');
    });

    it('never says that it is empty before it knows', async () => {
      await setup(({ runtime }) => runtime.ready.set(false));
      expect(dom.text).not.toContain('Nothing tracked');
      data.runtime.ready.set(true);
      data.settings.settings.set(undefined);
      await dom.settle();
      expect(dom.text).not.toContain('Nothing tracked');
      data.settings.settings.set(defaultSettings('UTC'));
      data.entries.loaded.set(false);
      await dom.settle();
      expect(dom.text).not.toContain('Nothing tracked');
    });

    it('explains a storage failure, also if it never got ready', async () => {
      await setup(({ runtime, away }) => {
        runtime.ready.set(false);
        runtime.storageError.set(true);
        away.notice.set(notice);
      });
      expect(dom.text).toContain("Stint can't save time here");
      expect(dom.buttons).toEqual([]);
    });
  });

  describe('list (U5)', () => {
    it('shows the total and each entry', async () => {
      await setup(({ entries }) =>
        entries.today.set([unassignedRow, assignedRow, generalRow]),
      );
      expect(dom.text).toContain('Total today 2:32:00');
      const [unassigned, assigned, general] = dom
        .all('li')
        .map((row) => row.textContent?.replace(/\s+/g, ' '));
      expect(unassigned).toContain('No task');
      expect(assigned).toContain('Write proposal Acme');
      expect(assigned).toContain('Stopped: screen locked');
      expect(assigned).toContain('09:05–10:47');
      expect(general).toContain('Admin General task');
      expect(general).toContain('Started yesterday, 23:30');
      expect(general).toContain('00:00–00:20');
      expect(general).toContain('0:20:00');
    });

    it('marks the running entry with a word', async () => {
      await setup(({ entries }) =>
        entries.today.set([{ entry: entry(), seconds: 3600 }]),
      );
      expect(dom.find('li').textContent).toContain('Running');
      expect(dom.find('li').textContent).toContain('14:00–now');
    });
  });

  describe('Assign (U1, U9)', () => {
    beforeEach(async () => {
      await setup(({ entries }) =>
        entries.today.set([unassignedRow, assignedRow]),
      );
      await dom.click(dom.button('Assign 11:00–11:30'));
    });

    it('opens the picker with the focus in it, without "No task"', () => {
      expect(document.activeElement).toBe(dom.input);
      expect(dom.find('[role=dialog]').getAttribute('aria-label')).toBe(
        'Assign 11:00–11:30',
      );
      expect(dom.options).toEqual(['Admin', 'Write proposal', 'Invoices']);
    });

    it('opens below when the room above is under the header', async () => {
      await dom.press('Escape');
      const header = document.createElement('div');
      header.dataset['stickyHeader'] = '';
      document.body.append(header);
      const row = dom.find('tt-entry-row');
      vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 1280, 117),
      );
      vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, innerHeight / 2, 900, 44),
      );
      await dom.click(dom.button('Assign 11:00–11:30'));
      header.remove();
      const dialog = dom.find('[role=dialog]');
      expect(dialog.classList).toContain('md:top-full');
      expect(dialog.style.getPropertyValue('--room')).toBe(
        `${innerHeight / 2 - 44 - 12}px`,
      );
    });

    it('assigns the picked task and moves the focus to the name', async () => {
      await dom.press('ArrowDown');
      await dom.press('Enter');
      expect(data.entries.assignments).toEqual([['c', 't1']]);
      expect(dom.all('[role=dialog]')).toEqual([]);
      expect(document.activeElement?.textContent?.trim()).toBe('No task');
    });

    it('creates a task and assigns it', async () => {
      await dom.type('Plan');
      await dom.press('Enter');
      expect(data.projects.createdNames).toEqual(['Plan']);
      expect(data.entries.assignments).toEqual([['c', 'new-Plan']]);
    });

    it('closes with Escape and gives the focus back', async () => {
      await dom.press('Escape');
      expect(dom.all('[role=dialog]')).toEqual([]);
      expect(document.activeElement).toBe(dom.button('Assign 11:00–11:30'));
    });

    it('says when it was not saved', async () => {
      vi.spyOn(data.entries, 'assign').mockRejectedValue(new Error('no'));
      await dom.press('Enter');
      expect(dom.text).toContain("Couldn't save. Try again.");
      expect(handleError).toHaveBeenCalledTimes(1);
    });
  });

  describe('away banner', () => {
    async function banner(
      more: Partial<AwayNotice>,
      keepableUntil: string | null = notice.returnedAt,
      running = false,
    ) {
      await setup(({ away, timer }) => {
        away.notice.set({ ...notice, ...more });
        away.keepableUntil.set(keepableUntil);
        timer.running.set(running ? entry() : null);
      });
    }
    const message = () =>
      dom.find('[role=status]').textContent?.replace(/\s+/g, ' ').trim();

    it('offers Resume, Keep and Dismiss', async () => {
      await banner({});
      expect(message()).toBe(
        'Timer stopped at 14:00. Screen locked for 47 min. Keep adds the 47 min to that entry.',
      );
      expect(dom.buttons).toEqual(['Resume', 'Keep the 47 min', 'Dismiss']);
    });

    it('asks', async () => {
      await banner({ action: 'ask', reason: 'sleep' });
      expect(message()).toContain('Computer asleep for 47 min.');
      expect(message()).toContain('Keep going counts everything since 14:00.');
      expect(dom.buttons).toEqual([
        'Keep going',
        'Resume without it',
        'Stop at 14:00',
      ]);
    });

    it("doesn't offer Keep going when something else was tracked since", async () => {
      await banner({ action: 'ask' }, '2026-01-15T14:12:00.000Z');
      data.away.canKeepGoing.set(false);
      await dom.settle();
      expect(dom.buttons).toEqual([
        'Resume',
        'Keep the first 12 min',
        'Dismiss',
      ]);
      expect(message()).not.toContain('Keep going');
    });

    it.each(['stop', 'ask'] as const)(
      'offers only Keep and Dismiss while something runs (%s)',
      async (action) => {
        await banner({ action }, '2026-01-15T14:12:00.000Z', true);
        expect(dom.buttons).toEqual(['Keep the first 12 min', 'Dismiss']);
        expect(message()).toContain(
          'Keep adds the first 12 min to that entry.',
        );
      },
    );

    it.each([null, '2026-01-15T14:00:59.000Z'])(
      'hides Keep when it could keep until %s',
      async (until) => {
        await banner({}, until);
        expect(dom.buttons).toEqual(['Resume', 'Dismiss']);
        expect(message()).not.toContain('Keep');
      },
    );

    it('names the task, though its entry is not in the list', async () => {
      await banner({ stoppedAt: '2026-01-14T17:32:00.000Z' }, null);
      data.away.stoppedTask.set(proposal);
      await dom.settle();
      expect(message()).toMatch(
        /^Write proposal stopped yesterday at 17:32\. Screen locked for/,
      );
      expect(message()).not.toContain('Timer');
    });

    it('leaves out an unknown length and names an earlier day', async () => {
      await banner(
        { stoppedAt: '2026-01-14T17:32:00.000Z', returnedAt: null },
        null,
      );
      expect(message()).toBe(
        'Timer stopped yesterday at 17:32. Screen locked.',
      );
      data.away.notice.set({
        ...notice,
        stoppedAt: '2025-12-20T17:32:00.000Z',
        returnedAt: '2025-12-20T17:32:30.000Z',
      });
      await dom.settle();
      expect(message()).toBe(
        'Timer stopped on 20 Dec at 17:32. Screen locked for less than 1 min.',
      );
    });

    it.each([
      ['stop', 'Resume', 'resume'],
      ['stop', 'Keep the 47 min', 'keep'],
      ['stop', 'Dismiss', 'dismiss'],
      ['ask', 'Keep going', 'keepGoing'],
      ['ask', 'Resume without it', 'resume'],
      ['ask', 'Stop at 14:00', 'dismiss'],
    ] as const)('%s: "%s" does %s', async (action, label, answer) => {
      await banner({ action });
      await dom.click(dom.button(label));
      expect(data.away.answers).toEqual([answer]);
      expect(document.activeElement).toBe(dom.find('h1'));
      expect(message()).toBe('');
    });

    it('stays after a failure and says so', async () => {
      await banner({});
      vi.spyOn(data.away, 'keep').mockRejectedValue(new Error('no'));
      await dom.click(dom.button('Keep the 47 min'));
      expect(dom.text).toContain("Couldn't save. Try again.");
      expect(dom.button('Keep the 47 min').disabled).toBe(false);
    });
  });

  describe('idle detection', () => {
    const withEntry = ({ entries }: FakeData) =>
      entries.today.set([assignedRow]);

    it('asks for the permission within the click', async () => {
      await setup((fakes) => {
        withEntry(fakes);
        fakes.monitor.capability.set('prompt');
      });
      expect(data.monitor.permissionRequests).toBe(0);
      dom.button('Enable idle detection').click();
      expect(data.monitor.permissionRequests).toBe(1);
      data.monitor.capability.set('granted');
      await dom.settle();
      expect(dom.buttons).toEqual([]);
    });

    it('survives a permission request that fails', async () => {
      await setup((fakes) => {
        withEntry(fakes);
        fakes.monitor.capability.set('prompt');
      });
      vi.spyOn(data.monitor, 'requestPermission').mockRejectedValue(
        new Error('no'),
      );
      await dom.click(dom.button('Enable idle detection'));
      expect(handleError).toHaveBeenCalledTimes(1);
      expect(dom.text).not.toContain("Couldn't save");
    });

    it('shows the tip once where it is not supported', async () => {
      await setup((fakes) => {
        withEntry(fakes);
        fakes.monitor.capability.set('unsupported');
      });
      expect(dom.text).toContain('Chrome and Edge on a computer can.');
      await dom.click(dom.button('Dismiss'));
      expect(data.hints.dismissed()).toEqual(new Set(['idle-unsupported']));
      expect(dom.text).not.toContain('Chrome and Edge');
      expect(document.activeElement).toBe(dom.find('h1'));
    });

    it.each([
      ['an away notice asks first', (d: FakeData) => d.away.notice.set(notice)],
      ['there are no entries', (d: FakeData) => d.entries.today.set([])],
      [
        'the dismissed hints are loading',
        (d: FakeData) => d.hints.dismissed.set(undefined),
      ],
      ['it was answered', (d: FakeData) => d.monitor.capability.set('denied')],
    ])('shows nothing when %s', async (_, change) => {
      await setup((fakes) => {
        withEntry(fakes);
        fakes.monitor.capability.set('prompt');
        change(fakes);
      });
      expect(dom.all('[aria-label="Idle detection"]')).toEqual([]);
    });
  });
});
