import { ABOUT, HELP, LAYER_LABELS, MENU } from './copy';
import type { Keys } from './keys';
import type { LayerControl } from './layer-control';
import type { Layers } from './layers';

export interface MenuDeps {
  keys: Keys;
  layers: LayerControl;
  /** The Phase 0 theme button; moved into the menu row, behaviour unchanged. */
  themeToggle: HTMLButtonElement;
  catalogue: { toggle(opener: HTMLElement): void; onChange(handler: (open: boolean) => void): void };
  /** Close the card and fly back to the whole instrument. */
  home(): void;
  /** Where the About link sits in the title cartouche, if present. */
  cartouche: HTMLElement | null;
}

export interface Menu {
  element: HTMLElement;
  /** Open (or close) the About panel, returning focus to `opener` when it closes. */
  openAbout(opener: HTMLElement): void;
  /** Close any open popover; true if one was open. */
  closePopover(): boolean;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(className: string, text: string): HTMLButtonElement {
  const b = el('button', className, text);
  b.type = 'button';
  return b;
}

function link(text: string, href: string): HTMLAnchorElement {
  const a = el('a', 'plate-link', text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

interface Popover {
  panel: HTMLElement;
  /** The control that opened it, to return focus to. */
  opener: HTMLElement | null;
  /** The menu button that toggles it (aria-expanded), if any. */
  toggle: HTMLButtonElement | null;
}

/** The top-right menu (spec §7): theme, Layers, Catalogue, Help, Fullscreen, Whole instrument. */
export function mountMenu(root: HTMLElement, deps: MenuDeps): Menu {
  const nav = el('nav', 'menu');
  nav.setAttribute('aria-label', MENU.label);
  const layersButton = button('plate-button', MENU.layers);
  const catalogueButton = button('plate-button', MENU.catalogue);
  const helpButton = button('plate-button', MENU.help);
  const fullscreenButton = button('plate-button', MENU.fullscreen);
  const homeButton = button('plate-button', MENU.home);
  deps.themeToggle.classList.add('menu__theme');
  nav.append(deps.themeToggle, layersButton, catalogueButton, helpButton, fullscreenButton, homeButton);
  root.append(nav);

  // ---- Popovers: one at a time, non-modal, close on outside click and Escape ----------
  let open: Popover | null = null;
  const popovers: Popover[] = [];

  function makePopover(id: string, title: string, toggle: HTMLButtonElement | null): Popover {
    const panel = el('section', 'popover plate');
    panel.id = id;
    panel.hidden = true;
    panel.tabIndex = -1;
    panel.setAttribute('aria-label', title);
    const head = el('div', 'popover__head');
    const close = button('popover__close', '×');
    close.setAttribute('aria-label', `${MENU.close}: ${title}`);
    close.addEventListener('click', () => closePopover());
    head.append(el('h2', 'popover__title', title), close);
    panel.append(head);
    if (toggle) {
      toggle.setAttribute('aria-controls', id);
      toggle.setAttribute('aria-expanded', 'false');
    }
    const p = { panel, opener: null, toggle };
    popovers.push(p);
    root.append(panel);
    return p;
  }

  function openPopover(p: Popover, opener: HTMLElement): void {
    if (open === p) {
      closePopover();
      return;
    }
    if (open) closePopover(false);
    open = p;
    p.opener = opener;
    p.panel.hidden = false;
    p.toggle?.setAttribute('aria-expanded', 'true');
    // Move focus into the panel: its first checkbox, or the panel itself (Tab goes on from there).
    (p.panel.querySelector<HTMLElement>('input') ?? p.panel).focus();
  }

  function closePopover(refocus = true): boolean {
    if (!open) return false;
    const p = open;
    open = null;
    p.panel.hidden = true;
    p.toggle?.setAttribute('aria-expanded', 'false');
    if (refocus && p.panel.contains(document.activeElement)) p.opener?.focus();
    else if (refocus && document.activeElement === document.body) p.opener?.focus();
    return true;
  }

  document.addEventListener('pointerdown', (e) => {
    if (!open) return;
    const target = e.target as Node;
    if (open.panel.contains(target) || open.opener?.contains(target) || open.toggle?.contains(target)) return;
    closePopover(false);
  });
  deps.keys.bind(['Escape'], () => closePopover(), 20);

  // ---- Layers ----------------------------------------------------------------------------
  const layersPopover = makePopover('layers-panel', MENU.layers, layersButton);
  const list = el('ul', 'layers');
  const boxes = new Map<keyof Layers, HTMLInputElement>();
  for (const key of Object.keys(LAYER_LABELS) as (keyof Layers)[]) {
    const item = el('li', 'layers__item');
    const label = el('label', 'layers__label');
    const box = el('input', 'layers__box');
    box.type = 'checkbox';
    box.checked = deps.layers.layers[key];
    box.addEventListener('change', () => deps.layers.set(key, box.checked));
    label.append(box, document.createTextNode(LAYER_LABELS[key]));
    item.append(label);
    list.append(item);
    boxes.set(key, box);
  }
  layersPopover.panel.append(list);
  deps.layers.onChange((l) => {
    for (const [key, box] of boxes) box.checked = l[key];
  });
  layersButton.addEventListener('click', () => openPopover(layersPopover, layersButton));

  // ---- Help --------------------------------------------------------------------------------
  const helpPopover = makePopover('help-panel', HELP.title, helpButton);
  const helpList = el('ul', 'help__list');
  for (const line of HELP.items) helpList.append(el('li', 'help__item', line));
  const keyList = el('dl', 'help__keys');
  for (const [key, meaning] of HELP.keys) {
    const row = el('div', 'help__key');
    row.append(el('dt', 'help__kbd', key), el('dd', 'help__meaning', meaning));
    keyList.append(row);
  }
  const aboutFromHelp = button('plate-button help__about', HELP.about);
  helpPopover.panel.append(helpList, el('h3', 'popover__subtitle', HELP.keysTitle), keyList, aboutFromHelp);
  helpButton.addEventListener('click', () => openPopover(helpPopover, helpButton));
  deps.keys.bind(['?'], () => openPopover(helpPopover, helpButton));

  // ---- About ---------------------------------------------------------------------------------
  const aboutPopover = makePopover('about-panel', ABOUT.title, null);
  aboutPopover.panel.classList.add('popover--about');
  const credits = el('ul', 'about__credits');
  for (const c of ABOUT.credits) {
    const item = el('li', 'about__credit');
    item.append(link(c.text, c.href));
    if (c.licence && c.licenceHref) item.append(document.createTextNode(' · '), link(c.licence, c.licenceHref));
    credits.append(item);
  }
  const back = el('p', 'about__back');
  back.append(link(ABOUT.back, ABOUT.backHref));
  aboutPopover.panel.append(el('p', 'about__intro', ABOUT.intro), el('h3', 'popover__subtitle', ABOUT.creditsTitle), credits, back);
  // From Help, About replaces it; focus returns to the Help button.
  aboutFromHelp.addEventListener('click', () => openPopover(aboutPopover, helpButton));
  if (deps.cartouche) {
    const aboutLink = button('cartouche__about', HELP.about);
    aboutLink.addEventListener('click', () => openPopover(aboutPopover, aboutLink));
    deps.cartouche.append(aboutLink);
  }

  // ---- Catalogue, fullscreen, home ------------------------------------------------------------
  catalogueButton.setAttribute('aria-controls', 'catalogue');
  catalogueButton.setAttribute('aria-expanded', 'false');
  catalogueButton.addEventListener('click', () => deps.catalogue.toggle(catalogueButton));
  deps.catalogue.onChange((isOpen) => catalogueButton.setAttribute('aria-expanded', String(isOpen)));

  if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
    fullscreenButton.addEventListener('click', () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen().catch(() => undefined);
    });
    document.addEventListener('fullscreenchange', () => {
      fullscreenButton.textContent = document.fullscreenElement ? MENU.leaveFullscreen : MENU.fullscreen;
    });
  } else {
    fullscreenButton.hidden = true;
  }

  homeButton.addEventListener('click', () => {
    closePopover(false);
    deps.home();
  });

  return {
    element: nav,
    openAbout(opener) {
      openPopover(aboutPopover, opener);
    },
    closePopover() {
      return closePopover();
    },
  };
}
