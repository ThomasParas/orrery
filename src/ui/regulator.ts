import { calendarFromUt, formatDate } from '../sim/calendar';
import type { Clock } from '../sim/clock';
import { REGULATOR } from './copy';
import type { Keys } from './keys';
import {
  PRESET_INDICES, presetAriaLabel, presetText, pressedPreset, rateLine, rememberRun, resolveDateInput,
  spaceAction, type Run,
} from './regulator-model';

export interface Regulator {
  element: HTMLElement;
  update(): void;
}

const MESSAGE_MS = 8000;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** The time regulator (spec §7): date (click to type), Now, thirteen speeds, the rate in words. */
export function mountRegulator(root: HTMLElement, clock: Clock, keys: Keys): Regulator {
  const section = el('section', 'regulator plate');
  section.setAttribute('aria-label', REGULATOR.label);

  const dateRow = el('div', 'regulator__row');
  const dateButton = el('button', 'regulator__date');
  dateButton.type = 'button';
  dateButton.title = REGULATOR.dateHint;
  const input = el('input', 'regulator__input');
  input.type = 'text';
  input.hidden = true;
  input.spellcheck = false;
  input.autocomplete = 'off';
  input.setAttribute('aria-label', REGULATOR.inputLabel);
  const now = el('button', 'plate-button regulator__now', REGULATOR.now);
  now.type = 'button';
  now.title = REGULATOR.nowLabel;
  dateRow.append(dateButton, input, now);

  const message = el('p', 'regulator__message');
  message.setAttribute('role', 'status');
  input.setAttribute('aria-describedby', 'regulator-message');
  message.id = 'regulator-message';

  const presets = el('div', 'regulator__presets');
  presets.setAttribute('role', 'group');
  presets.setAttribute('aria-label', REGULATOR.speedsLabel);
  const back = el('span', 'regulator__arrow', '◀◀');
  back.setAttribute('aria-hidden', 'true');
  presets.append(back);
  const buttons = new Map<number, HTMLButtonElement>();
  for (const index of PRESET_INDICES) {
    const b = el('button', `regulator__speed${index === 0 ? ' regulator__speed--pause' : ''}`, presetText(index));
    b.type = 'button';
    b.setAttribute('aria-label', presetAriaLabel(index));
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => clock.setSpeedIndex(index));
    buttons.set(index, b);
    presets.append(b);
  }
  const fwd = el('span', 'regulator__arrow', '▶▶');
  fwd.setAttribute('aria-hidden', 'true');
  presets.append(fwd);

  const rate = el('p', 'regulator__rate');
  section.append(dateRow, message, presets, rate);
  root.append(section);

  // On a narrow screen the presets scroll sideways: start with the pause in the middle.
  function centrePause(): void {
    if (presets.scrollWidth <= presets.clientWidth) return;
    const pause = buttons.get(0);
    if (pause) presets.scrollLeft = pause.offsetLeft - presets.offsetLeft - (presets.clientWidth - pause.offsetWidth) / 2;
  }
  requestAnimationFrame(centrePause);
  matchMedia('(max-width: 820px)').addEventListener('change', () => requestAnimationFrame(centrePause));

  // ---- Messages ------------------------------------------------------------------------
  let messageTimer = 0;
  function say(text: string, sticky: boolean): void {
    window.clearTimeout(messageTimer);
    message.textContent = text;
    if (!sticky) messageTimer = window.setTimeout(() => (message.textContent = ''), MESSAGE_MS);
  }

  // ---- Typed dates -----------------------------------------------------------------------
  let shownDate = '';
  function openInput(): void {
    say('', true);
    input.value = shownDate;
    dateButton.hidden = true;
    input.hidden = false;
    input.focus();
    input.select();
  }
  function closeInput(refocus: boolean): void {
    if (input.hidden) return;
    input.hidden = true;
    dateButton.hidden = false;
    if (refocus) dateButton.focus();
  }
  dateButton.addEventListener('click', openInput);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      say('', true);
      closeInput(true);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const r = resolveDateInput(input.value);
      if (r.kind === 'error') {
        say(r.message, true);   // keep the field open; the clock's date is untouched
        input.select();
        return;
      }
      clock.jumpTo(r.ut);
      say(r.kind === 'clamped' ? r.message : '', r.kind !== 'clamped');
      closeInput(true);
    }
  });
  input.addEventListener('blur', () => {
    if (input.hidden) return;
    say('', true);
    closeInput(false);
  });

  now.addEventListener('click', () => clock.goNow(Date.now()));

  // ---- Keys: space, [ ], N --------------------------------------------------------------
  let lastRun: Run = 'real';
  keys.bind([' '], () => {
    const action = spaceAction(clock, lastRun);
    if (action.kind === 'pause') clock.setSpeedIndex(0);
    else if (action.run === 'real') clock.runRealTime();
    else clock.setSpeedIndex(action.run);
  });
  keys.bind(['['], () => clock.step(-1));
  keys.bind([']'], () => clock.step(1));
  keys.bind(['n'], () => clock.goNow(Date.now()));

  // ---- Per frame: touch the DOM only when something visible changed ----------------------
  let shownPressed: number | 'now' | null | undefined;
  let shownRate = '';
  function update(): void {
    lastRun = rememberRun(lastRun, clock);
    const date = formatDate(calendarFromUt(clock.ut));
    if (date !== shownDate) {
      shownDate = date;
      dateButton.textContent = date;
    }
    const pressed = pressedPreset(clock);
    if (pressed !== shownPressed) {
      shownPressed = pressed;
      now.setAttribute('aria-pressed', String(pressed === 'now'));
      for (const [index, b] of buttons) b.setAttribute('aria-pressed', String(index === pressed));
    }
    const line = rateLine(clock);
    if (line !== shownRate) {
      shownRate = line;
      rate.textContent = line;
    }
  }
  update();

  return { element: section, update };
}
