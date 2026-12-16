import {
  addDays,
  dayOfWeek,
  isLocalDate,
  localDateOf,
  startOfLocalDay,
} from './local-date';

describe('localDateOf', () => {
  it('uses the local day of the zone', () => {
    expect(localDateOf('2026-12-16T23:30:00Z', 'Europe/Madrid')).toBe(
      '2026-12-17',
    );
    expect(localDateOf('2026-12-16T23:30:00Z', 'America/New_York')).toBe(
      '2026-12-16',
    );
    expect(localDateOf('2026-12-16T23:30:00Z', 'UTC')).toBe('2026-12-16');
  });

  it('puts local midnight on the new day and the second before on the old one', () => {
    expect(localDateOf('2026-12-16T23:00:00Z', 'Europe/Madrid')).toBe(
      '2026-12-17',
    );
    expect(localDateOf('2026-12-16T22:59:59Z', 'Europe/Madrid')).toBe(
      '2026-12-16',
    );
  });

  it('accepts offsets in the instant', () => {
    expect(localDateOf('2026-12-17T00:30:00+01:00', 'UTC')).toBe('2026-12-16');
  });

  it('throws RangeError for an invalid zone or instant', () => {
    expect(() => localDateOf('2026-12-16T10:00:00Z', 'Mars/Base')).toThrow(
      RangeError,
    );
    expect(() => localDateOf('2026-12-16T10:00:00Z', '')).toThrow(RangeError);
    expect(() => localDateOf('nope', 'UTC')).toThrow(RangeError);
  });
});

describe('startOfLocalDay', () => {
  it('is local midnight on an ordinary day', () => {
    expect(startOfLocalDay('2026-12-16', 'Europe/Madrid')).toBe(
      '2026-12-15T23:00:00.000Z',
    );
    expect(startOfLocalDay('2026-12-16', 'America/New_York')).toBe(
      '2026-12-16T05:00:00.000Z',
    );
    expect(startOfLocalDay('2026-12-16', 'UTC')).toBe(
      '2026-12-16T00:00:00.000Z',
    );
  });

  it('handles the Madrid DST days (23 h and 25 h)', () => {
    expect(startOfLocalDay('2026-03-29', 'Europe/Madrid')).toBe(
      '2026-03-28T23:00:00.000Z',
    );
    expect(startOfLocalDay('2026-03-30', 'Europe/Madrid')).toBe(
      '2026-03-29T22:00:00.000Z',
    );
    expect(startOfLocalDay('2026-10-25', 'Europe/Madrid')).toBe(
      '2026-10-24T22:00:00.000Z',
    );
    expect(startOfLocalDay('2026-10-26', 'Europe/Madrid')).toBe(
      '2026-10-25T23:00:00.000Z',
    );
  });

  it('uses the first existing second when midnight is skipped (Santiago, spring)', () => {
    // 2026-09-06 00:00 -04 jumps to 01:00 -03.
    expect(startOfLocalDay('2026-09-06', 'America/Santiago')).toBe(
      '2026-09-06T04:00:00.000Z',
    );
    expect(startOfLocalDay('2026-09-05', 'America/Santiago')).toBe(
      '2026-09-05T04:00:00.000Z',
    );
    expect(startOfLocalDay('2026-09-07', 'America/Santiago')).toBe(
      '2026-09-07T03:00:00.000Z',
    );
  });

  it('uses the second local midnight when the hour before midnight repeats (Santiago, autumn)', () => {
    // 2026-04-05 00:00 -03 falls back to 2026-04-04 23:00 -04.
    expect(startOfLocalDay('2026-04-04', 'America/Santiago')).toBe(
      '2026-04-04T03:00:00.000Z',
    );
    expect(startOfLocalDay('2026-04-05', 'America/Santiago')).toBe(
      '2026-04-05T04:00:00.000Z',
    );
  });

  it('gives a skipped calendar day zero length (Samoa, 2011-12-30)', () => {
    expect(startOfLocalDay('2011-12-30', 'Pacific/Apia')).toBe(
      '2011-12-30T10:00:00.000Z',
    );
    expect(startOfLocalDay('2011-12-31', 'Pacific/Apia')).toBe(
      '2011-12-30T10:00:00.000Z',
    );
  });

  it('agrees with localDateOf at the boundary', () => {
    const start = startOfLocalDay('2026-09-06', 'America/Santiago');
    expect(localDateOf(start, 'America/Santiago')).toBe('2026-09-06');
    expect(localDateOf('2026-09-06T03:59:59.000Z', 'America/Santiago')).toBe(
      '2026-09-05',
    );
  });

  it('throws RangeError for an invalid day or zone', () => {
    expect(() => startOfLocalDay('2026-02-30', 'UTC')).toThrow(RangeError);
    expect(() => startOfLocalDay('2026-12-16', 'Mars/Base')).toThrow(
      RangeError,
    );
  });
});

describe('addDays', () => {
  it('does calendar arithmetic', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2026-12-16', 0)).toBe('2026-12-16');
    expect(addDays('2026-12-16', 365)).toBe('2027-12-16');
  });

  it('is not affected by DST (no zone involved)', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
  });

  it('throws RangeError for an invalid day or a non-integer count', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow(RangeError);
    expect(() => addDays('2026-12-16', 0.5)).toThrow(RangeError);
  });
});

describe('dayOfWeek', () => {
  it('returns 0 = Sunday ... 6 = Saturday', () => {
    expect(dayOfWeek('2026-12-16')).toBe(3);
    expect(dayOfWeek('2026-12-13')).toBe(0);
    expect(dayOfWeek('2026-12-14')).toBe(1);
    expect(dayOfWeek('2026-12-19')).toBe(6);
    expect(dayOfWeek('1970-01-01')).toBe(4);
    expect(dayOfWeek('1969-12-28')).toBe(0);
  });

  it('throws RangeError for an invalid day', () => {
    expect(() => dayOfWeek('2026-12-32')).toThrow(RangeError);
  });
});

describe('isLocalDate', () => {
  it.each(['2026-12-16', '2028-02-29', '2000-02-29', '0001-01-01'])(
    'accepts %s',
    (value) => {
      expect(isLocalDate(value)).toBe(true);
    },
  );

  it.each([
    '2026-02-30',
    '2026-02-29',
    '1900-02-29',
    '2026-13-01',
    '2026-00-10',
    '2026-12-00',
    '2026-1-01',
    '2026-12-16T00:00:00Z',
    ' 2026-12-16',
    '',
  ])('rejects %j', (value) => {
    expect(isLocalDate(value)).toBe(false);
  });

  it('rejects non-strings', () => {
    expect(isLocalDate(20261216 as unknown as string)).toBe(false);
  });
});
