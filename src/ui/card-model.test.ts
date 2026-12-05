import { describe, expect, it } from 'vitest';
import { bodyById } from '../sim/bodies';
import { utFromCalendar } from '../sim/calendar';
import { constellationOf } from '../sim/ephemeris';
import { computeSystem } from '../sim/system';
import { length, scale, sub } from '../sim/vec';
import { bodyCard, constellationCard, listNames, starCard } from './card-model';
import { formatDistance } from './format';

const state = computeSystem(utFromCalendar({ year: 2026, month: 12, day: 5, hour: 0, minute: 0 }));
const at = (id: string) => state.bodies.get(id)!.helio!;
const fact = (card: { facts: { label: string; text: string }[] }, label: string) => card.facts.find((f) => f.label === label)?.text;

describe('listNames', () => {
  it('joins names in plain English', () => {
    expect(listNames([])).toBe('');
    expect(listNames(['Mars'])).toBe('Mars');
    expect(listNames(['Mars', 'Venus'])).toBe('Mars and Venus');
    expect(listNames(['The Moon', 'Mars', 'Venus'])).toBe('The Moon, Mars and Venus');
  });
});

describe('bodyCard', () => {
  it('gives a planet its distances, year, day, discovery and constellation', () => {
    const card = bodyCard(bodyById('jupiter')!, state);
    expect(card.title).toBe('Jupiter');
    expect(card.group).toBe('The Planets');
    expect(fact(card, 'From the Sun')).toBe(formatDistance(length(at('jupiter'))));
    expect(fact(card, 'From the Earth')).toBe(formatDistance(length(sub(at('jupiter'), at('earth')))));
    expect(fact(card, 'Year')).toBe('11.86 years');
    expect(fact(card, 'Day')).toBe('9.9 hours');
    expect(card.discovery).toBe('Known since antiquity');
    expect(card.constellation).toBe(`Seen from Earth, it lies in ${constellationOf(sub(at('jupiter'), at('earth'))).name}`);
    expect(card.note).toBe(null);
  });
  it('says a backwards spin, and times a moon round its planet', () => {
    expect(fact(bodyCard(bodyById('venus')!, state), 'Day')).toBe('243.02 days, turning backwards');
    const moon = bodyCard(bodyById('io')!, state);
    expect(fact(moon, 'Year')).toBe(undefined);
    expect(fact(moon, 'Goes round its planet in')).toBe('42.5 hours');
    expect(fact(moon, 'Day')).toBe(undefined);
    expect(moon.discovery).toBe('Discovered by Galileo Galilei, 1610');
  });
  it('leaves out what does not apply to the Sun and the Earth', () => {
    const sun = bodyCard(bodyById('sun')!, state);
    expect(fact(sun, 'From the Sun')).toBe(undefined);
    expect(fact(sun, 'Year')).toBe(undefined);
    expect(sun.constellation).toBe('Seen from Earth, it lies in Ophiuchus');
    const earth = bodyCard(bodyById('earth')!, state);
    expect(fact(earth, 'From the Earth')).toBe(undefined);
    expect(earth.constellation).toBe(null);
  });
  it('shows a hidden comet’s reason instead of distances', () => {
    const in1986 = computeSystem(utFromCalendar({ year: 1986, month: 2, day: 9, hour: 0, minute: 0 }));
    const card = bodyCard(bodyById('haleBopp')!, in1986);
    expect(card.note).toMatch(/^Not shown before September 1992/);
    expect(fact(card, 'From the Sun')).toBe(undefined);
    expect(fact(card, 'From the Earth')).toBe(undefined);
    expect(card.constellation).toBe(null);
    expect(fact(card, 'Year')).toBeDefined();
  });
});

describe('starCard', () => {
  it('names the star, its magnitude and constellation', () => {
    const moonDir = sub(at('moon'), at('earth'));
    const card = starCard({ hr: 2491, name: 'Sirius', mag: -1.46, dir: scale(moonDir, 1 / length(moonDir)) }, state);
    expect(card.title).toBe('Sirius');
    expect(fact(card, 'Magnitude')).toBe('−1.46');
    expect(fact(card, 'In the constellation')).toBe(constellationOf(moonDir).name);
    expect(fact(card, 'In front of it from Earth')).toMatch(/The Moon/);
  });
  it('calls an unnamed star by its catalogue number and says when nothing stands before it', () => {
    const sun = sub(at('sun'), at('earth'));
    const away = scale(sun, -1 / length(sun));
    const card = starCard({ hr: 1234, name: null, mag: 4.2, dir: away }, state);
    expect(card.title).toBe('HR 1234');
    expect(fact(card, 'Magnitude')).toBe('4.20');
    expect(fact(card, 'In front of it from Earth')).not.toMatch(/The Sun/);
  });
});

describe('constellationCard', () => {
  it('lists the planets within the constellation now', () => {
    const card = constellationCard({ id: 'Oph', name: 'Ophiuchus' }, state);
    expect(card.title).toBe('Ophiuchus');
    expect(fact(card, 'Within it now')).toMatch(/The Sun/);
    const empty = constellationCard({ id: 'UMi', name: 'Ursa Minor' }, state);
    expect(fact(empty, 'Within it now')).toBe('No planet lies within it now.');
  });
});
