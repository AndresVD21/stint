import { placeDialog } from './dialog-place';

const HEADER = 117;
const rowAt = (top: number) => ({ top, bottom: top + 44 });

describe('placeDialog', () => {
  it('opens below when a full list fits there', () => {
    expect(placeDialog(rowAt(250), HEADER, 800)).toEqual({
      above: false,
      room: 494,
    });
  });

  it('does not count the header as room above', () => {
    // 400 px to the top of the window, but only 283 px to the header.
    expect(placeDialog(rowAt(400), HEADER, 800)).toEqual({
      above: false,
      room: 344,
    });
  });

  it('opens above when there is more room, up to the header', () => {
    expect(placeDialog(rowAt(600), HEADER, 800)).toEqual({
      above: true,
      room: 471,
    });
  });

  it('never gives a negative height', () => {
    expect(placeDialog(rowAt(120), HEADER, 160).room).toBe(0);
  });
});
