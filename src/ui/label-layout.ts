export interface LabelItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  priority: number;
  visible: boolean;
}

interface Rect { left: number; right: number; top: number; bottom: number }

function rectOf(l: LabelItem): Rect {
  const left = l.x + 8;
  const top = l.y - l.height / 2;
  return { left, right: left + l.width, top, bottom: top + l.height };
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** Greedy overlap removal: highest priority first, ties by id. Returns kept ids. */
export function layoutLabels(items: readonly LabelItem[]): Set<string> {
  const order = items
    .filter((i) => i.visible)
    .sort((a, b) => b.priority - a.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const kept = new Set<string>();
  const rects: Rect[] = [];
  for (const item of order) {
    const r = rectOf(item);
    if (rects.some((k) => overlaps(r, k))) continue;
    rects.push(r);
    kept.add(item.id);
  }
  return kept;
}
