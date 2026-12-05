import { describe, expect, it } from 'vitest';
import { layoutLabels, type LabelItem } from './label-layout';

const item = (o: Partial<LabelItem> & { id: string }): LabelItem => ({
  x: 0, y: 0, width: 50, height: 12, priority: 1, visible: true, ...o,
});

describe('layoutLabels', () => {
  it('keeps disjoint labels', () => {
    const kept = layoutLabels([item({ id: 'a' }), item({ id: 'b', y: 100 }), item({ id: 'c', x: 200 })]);
    expect([...kept].sort()).toEqual(['a', 'b', 'c']);
  });
  it('higher priority wins an overlap', () => {
    const kept = layoutLabels([item({ id: 'low', priority: 1 }), item({ id: 'high', priority: 5, y: 3 })]);
    expect([...kept]).toEqual(['high']);
  });
  it('skips invisible labels', () => {
    const kept = layoutLabels([item({ id: 'a', visible: false }), item({ id: 'b', priority: 0 })]);
    expect([...kept]).toEqual(['b']);
  });
  it('breaks ties by id', () => {
    const a = layoutLabels([item({ id: 'b' }), item({ id: 'a' })]);
    const b = layoutLabels([item({ id: 'a' }), item({ id: 'b' })]);
    expect([...a]).toEqual(['a']);
    expect([...b]).toEqual(['a']);
  });
  it('touching rects do not overlap', () => {
    // anchored at x+8: first spans 8..58, second at x=50 spans 58..108
    const kept = layoutLabels([item({ id: 'a' }), item({ id: 'b', x: 50 })]);
    expect(kept.size).toBe(2);
  });
});
