import { PLATES } from './copy';

/**
 * Error plates and notes (spec §8), engraved: a double ruled border, centred, Old
 * Standard TT. A plate covers the instrument (no WebGL, a lost context); a note is small,
 * dismissible, and leaves the instrument working (star charts failed, phones).
 */

export interface Plate {
  element: HTMLElement;
  remove(): void;
}

/** A plate over the whole page, for when the instrument cannot draw. */
export function showErrorPlate(root: HTMLElement, text: string): Plate {
  const backdrop = document.createElement('div');
  backdrop.className = 'error-plate';
  backdrop.setAttribute('role', 'alert');
  const plate = document.createElement('div');
  plate.className = 'error-plate__plate plate';
  const message = document.createElement('p');
  message.className = 'error-plate__text';
  message.textContent = text;
  plate.append(message);
  backdrop.append(plate);
  root.append(backdrop);
  return { element: backdrop, remove: () => backdrop.remove() };
}

let noteStack: HTMLElement | null = null;

/** A small dismissible note at the top of the plate. */
export function showNote(root: HTMLElement, text: string, onDismiss?: () => void): Plate {
  if (!noteStack || !noteStack.isConnected) {
    noteStack = document.createElement('div');
    noteStack.className = 'notes';
    root.append(noteStack);
  }
  const note = document.createElement('div');
  note.className = 'note plate';
  note.setAttribute('role', 'status');
  note.setAttribute('aria-label', PLATES.noteLabel);
  const message = document.createElement('p');
  message.className = 'note__text';
  message.textContent = text;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'note__close';
  close.textContent = '×';
  close.setAttribute('aria-label', `${PLATES.dismiss}: ${text}`);
  const remove = () => {
    note.remove();
    onDismiss?.();
  };
  close.addEventListener('click', remove);
  note.append(message, close);
  noteStack.append(note);
  return { element: note, remove };
}

/** Phones (spec §7): "best seen on a larger screen", once per visit. */
export function maybeShowPhoneNote(root: HTMLElement, storage: Pick<Storage, 'getItem' | 'setItem'>): Plate | null {
  if (!matchMedia('(pointer: coarse) and (max-width: 820px)').matches) return null;
  const KEY = 'orrery.phoneNoteSeen';
  try {
    if (storage.getItem(KEY)) return null;
    storage.setItem(KEY, '1');
  } catch {
    // Storage denied: show it anyway.
  }
  return showNote(root, PLATES.phone);
}
