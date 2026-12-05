import { describe, expect, it } from 'vitest';
import { BODIES } from '../sim/bodies';
import { catalogueSections, windowNote } from './catalogue-model';

describe('catalogueSections', () => {
  it('lists every body once, grouped in the order of the groups', () => {
    const sections = catalogueSections(BODIES);
    expect(sections.map((s) => s.title)).toEqual(['The Sun', 'The Planets', 'Dwarf Planets', 'Moons', 'The Minor Planets', 'Comets']);
    expect(sections.flatMap((s) => s.bodies).length).toBe(BODIES.length);
    expect(sections[1].bodies.map((b) => b.id)).toEqual(['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']);
    expect(sections[5].bodies.map((b) => b.id)).toContain('halley');
  });
  it('leaves out empty groups', () => {
    expect(catalogueSections(BODIES.filter((b) => b.kind === 'moon')).map((s) => s.title)).toEqual(['Moons']);
  });
});

describe('windowNote', () => {
  it('shortens a hidden comet’s reason to its window', () => {
    expect(windowNote('Not shown before September 1992: its orbit is only reliable near September 2022.')).toBe('not shown before September 1992');
    expect(windowNote('Not shown after March 2045: its orbit is only reliable near March 1985.')).toBe('not shown after March 2045');
    expect(windowNote(null)).toBe(null);
  });
});
