import { BODIES } from '../sim/bodies';
import type { SystemState } from '../sim/system';
import { catalogueSections, windowNote } from './catalogue-model';
import { CATALOGUE, MENU } from './copy';
import type { Keys } from './keys';

export interface Catalogue {
  element: HTMLElement;
  readonly open: boolean;
  /** Open or close; focus returns to `opener` (or wherever it was) on close. */
  toggle(opener?: HTMLElement): void;
  close(): void;
  onChange(handler: (open: boolean) => void): void;
  /** Refresh the hidden-comet notes; cheap, call every frame. */
  update(state: SystemState): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** The catalogue drawer (spec §7): every body by group, sliding in from the left. */
export function mountCatalogue(root: HTMLElement, deps: { keys: Keys; select(id: string): void }): Catalogue {
  const aside = el('aside', 'catalogue plate');
  aside.id = 'catalogue';
  aside.setAttribute('aria-label', CATALOGUE.title);
  aside.inert = true;

  const head = el('div', 'popover__head');
  const close = el('button', 'popover__close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', `${MENU.close}: ${CATALOGUE.title}`);
  head.append(el('h2', 'popover__title', CATALOGUE.title), close);
  aside.append(head, el('p', 'catalogue__hint', CATALOGUE.hint));

  const notes = new Map<string, HTMLElement>();
  for (const section of catalogueSections(BODIES)) {
    const list = el('ul', 'catalogue__list');
    for (const body of section.bodies) {
      const item = el('li', 'catalogue__item');
      const b = el('button', 'catalogue__body', body.name);
      b.type = 'button';
      b.addEventListener('click', () => deps.select(body.id));
      item.append(b);
      if (body.kind === 'comet') {
        const note = el('span', 'catalogue__note');
        note.hidden = true;
        item.append(note);
        notes.set(body.id, note);
      }
      list.append(item);
    }
    aside.append(el('h3', 'catalogue__group', section.title), list);
  }
  root.append(aside);

  let isOpen = false;
  let returnTo: HTMLElement | null = null;
  const handlers = new Set<(open: boolean) => void>();

  function setOpen(next: boolean, opener?: HTMLElement): void {
    if (next === isOpen) return;
    isOpen = next;
    aside.classList.toggle('catalogue--open', next);
    aside.inert = !next;
    if (next) {
      returnTo = opener ?? (document.activeElement as HTMLElement | null);
      aside.querySelector<HTMLElement>('.catalogue__body')?.focus({ preventScroll: true });
    } else if (aside.contains(document.activeElement) || document.activeElement === document.body) {
      returnTo?.focus();
    }
    for (const h of handlers) h(next);
  }

  close.addEventListener('click', () => setOpen(false));
  deps.keys.bind(['c'], () => setOpen(!isOpen));
  deps.keys.bind(['Escape'], () => {
    if (!isOpen) return false;
    setOpen(false);
  }, 10);

  const shown = new Map<string, string | null>();
  return {
    element: aside,
    get open() {
      return isOpen;
    },
    toggle(opener) {
      setOpen(!isOpen, opener);
    },
    close() {
      setOpen(false);
    },
    onChange(handler) {
      handlers.add(handler);
    },
    update(state) {
      for (const [id, note] of notes) {
        const text = windowNote(state.bodies.get(id)?.hiddenReason ?? null);
        if (shown.get(id) === text) continue;
        shown.set(id, text);
        note.textContent = text ?? '';
        note.hidden = text === null;
      }
    },
  };
}
