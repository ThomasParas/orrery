import type { CardFact, CardModel } from './card-model';
import { CARD } from './copy';

/** Which camera button the card offers: Follow, Release, or neither (stars, hidden bodies). */
export type CardFollow = 'follow' | 'release' | null;

export interface CardHandlers {
  onFollow(): void;
  onRelease(): void;
  onClose(): void;
}

export interface Card {
  element: HTMLElement;
  /** Show or refresh the card; only text that changed is touched. */
  show(model: CardModel, follow: CardFollow): void;
  hide(): void;
  readonly open: boolean;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setText(node: HTMLElement, text: string | null): void {
  const value = text ?? '';
  if (node.textContent !== value) node.textContent = value;
  node.hidden = text === null || text === '';
}

/** The info card (spec §7), right-hand side. */
export function mountCard(root: HTMLElement, handlers: CardHandlers): Card {
  const aside = el('aside', 'card plate');
  aside.setAttribute('aria-label', CARD.label);
  aside.hidden = true;

  const title = el('h2', 'card__title');
  const group = el('p', 'card__group');
  const description = el('p', 'card__description');
  const note = el('p', 'card__note');
  note.setAttribute('role', 'status');
  const facts = el('dl', 'card__facts');
  const discovery = el('p', 'card__discovery');
  const constellation = el('p', 'card__constellation');

  const actions = el('div', 'card__actions');
  const follow = el('button', 'plate-button card__follow', CARD.follow);
  const release = el('button', 'plate-button card__release', CARD.release);
  const close = el('button', 'plate-button card__close', CARD.close);
  for (const b of [follow, release, close]) b.type = 'button';
  follow.addEventListener('click', handlers.onFollow);
  release.addEventListener('click', handlers.onRelease);
  close.addEventListener('click', handlers.onClose);
  actions.append(follow, release, close);

  aside.append(title, group, description, note, facts, discovery, constellation, actions);
  root.append(aside);

  let shownLabels = '';
  function setFacts(list: CardFact[]): void {
    const labels = list.map((f) => f.label).join('\n');
    if (labels !== shownLabels) {
      shownLabels = labels;
      facts.replaceChildren(...list.map((f) => {
        const row = el('div', 'card__fact');
        row.append(el('dt', 'card__label', f.label), el('dd', 'card__value', f.text));
        return row;
      }));
    } else {
      list.forEach((f, i) => setText(facts.children[i].lastElementChild as HTMLElement, f.text));
    }
    facts.hidden = list.length === 0;
  }

  return {
    element: aside,
    get open() {
      return !aside.hidden;
    },
    show(model, mode) {
      setText(title, model.title);
      setText(group, model.group);
      setText(description, model.description);
      setText(note, model.note);
      setFacts(model.facts);
      setText(discovery, model.discovery);
      setText(constellation, model.constellation);
      // Keep keyboard focus on the card when the button under it swaps.
      const focused = document.activeElement;
      follow.hidden = mode !== 'follow';
      release.hidden = mode !== 'release';
      if ((focused === follow && follow.hidden) || (focused === release && release.hidden)) {
        (mode === 'follow' ? follow : mode === 'release' ? release : close).focus();
      }
      aside.hidden = false;
    },
    hide() {
      aside.hidden = true;
      shownLabels = '';
    },
  };
}
