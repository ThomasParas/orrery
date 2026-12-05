export type Selection =
  | { kind: 'none' }
  | { kind: 'body'; id: string; following: boolean }
  | { kind: 'star'; hr: number }
  | { kind: 'constellation'; id: string };

export type SelectionTarget =
  | { kind: 'body'; id: string }
  | { kind: 'star'; hr: number }
  | { kind: 'constellation'; id: string };

export function clear(): Selection {
  return { kind: 'none' };
}

export function select(_sel: Selection, target: SelectionTarget): Selection {
  if (target.kind === 'body') return { kind: 'body', id: target.id, following: false };
  return { ...target };
}

export function follow(sel: Selection): Selection {
  return sel.kind === 'body' ? { ...sel, following: true } : sel;
}

export function release(sel: Selection): Selection {
  return sel.kind === 'body' ? { ...sel, following: false } : sel;
}

/** A hidden body releases the follow but keeps its card (spec §8). */
export function onBodyHidden(sel: Selection, id: string): Selection {
  return sel.kind === 'body' && sel.id === id ? release(sel) : sel;
}
