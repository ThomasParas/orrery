import { describe, expect, it } from 'vitest';
import { clear, follow, onBodyHidden, release, select, type Selection } from './selection';

const none: Selection = { kind: 'none' };

describe('selection', () => {
  it('selects a body, not following', () => {
    expect(select(none, { kind: 'body', id: 'mars' })).toEqual({ kind: 'body', id: 'mars', following: false });
  });
  it('selects a star and a constellation', () => {
    expect(select(none, { kind: 'star', hr: 2491 })).toEqual({ kind: 'star', hr: 2491 });
    expect(select(none, { kind: 'constellation', id: 'Ori' })).toEqual({ kind: 'constellation', id: 'Ori' });
  });
  it('selecting replaces and resets follow', () => {
    const s = follow(select(none, { kind: 'body', id: 'mars' }));
    expect(select(s, { kind: 'body', id: 'venus' })).toEqual({ kind: 'body', id: 'venus', following: false });
  });
  it('follow and release only affect a body selection', () => {
    const s = select(none, { kind: 'body', id: 'mars' });
    expect(follow(s)).toEqual({ kind: 'body', id: 'mars', following: true });
    expect(release(follow(s))).toEqual(s);
    expect(follow(none)).toBe(none);
    const star: Selection = { kind: 'star', hr: 1 };
    expect(follow(star)).toBe(star);
    expect(release(star)).toBe(star);
  });
  it('hiding the selected body releases follow but keeps the card', () => {
    const s = follow(select(none, { kind: 'body', id: 'halley' }));
    expect(onBodyHidden(s, 'halley')).toEqual({ kind: 'body', id: 'halley', following: false });
  });
  it('hiding another body changes nothing', () => {
    const s = follow(select(none, { kind: 'body', id: 'mars' }));
    expect(onBodyHidden(s, 'halley')).toBe(s);
    expect(onBodyHidden(none, 'halley')).toBe(none);
  });
  it('clear', () => expect(clear()).toEqual(none));
});
