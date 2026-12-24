/** Height of the Assign dialog with a full list, in px. */
const FULL_HEIGHT = 480;
/** The gap to the row plus some air at the other end, in px. */
const MARGIN = 12;

export interface DialogPlace {
  readonly above: boolean;
  /** The most height the dialog can take on that side, in px. */
  readonly room: number;
}

/**
 * Where the Assign dialog opens on wide screens: under its row, or above it if
 * it doesn't fit below and there is more room above. The sticky header covers
 * the top of the viewport, so the room above ends there.
 */
export function placeDialog(
  row: { readonly top: number; readonly bottom: number },
  headerBottom: number,
  viewportHeight: number,
): DialogPlace {
  const below = viewportHeight - row.bottom - MARGIN;
  const over = row.top - headerBottom - MARGIN;
  const above = below < FULL_HEIGHT && over > below;
  return { above, room: Math.max(0, above ? over : below) };
}
