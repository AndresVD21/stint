/** `S`, outside of text entry. Rules: docs/phases/phase-2.md, U2. */
export function isTimerKey(event: KeyboardEvent): boolean {
  return (
    event.key?.toLowerCase() === 's' &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !event.repeat &&
    !event.isComposing &&
    !event.defaultPrevented &&
    !isEditable(event.target)
  );
}

/** `⌘K` or `Ctrl+K`, anywhere. */
export function isPickerKey(event: KeyboardEvent): boolean {
  return (
    event.key?.toLowerCase() === 'k' &&
    event.metaKey !== event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey &&
    !event.repeat &&
    !event.isComposing
  );
}

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
    ) !== null
  );
}
