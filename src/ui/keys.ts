/**
 * Global keys for the interface. One `keydown` listener on `document`, which runs before
 * the rig's listener on `window`: a handler that returns true has handled the key, so the
 * event's default is prevented and the rig (which skips prevented events) leaves it alone.
 * Escape and H fall through to the rig (home) when no handler claims them.
 */
export type KeyHandler = (event: KeyboardEvent) => boolean | void;

interface Binding {
  keys: Set<string>;
  handler: KeyHandler;
  priority: number;
}

export interface Keys {
  /** Bind keys (as `KeyboardEvent.key`, letters case-insensitive); higher priority runs first. */
  bind(keys: string[], handler: KeyHandler, priority?: number): () => void;
}

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

const normal = (key: string) => (key.length === 1 ? key.toLowerCase() : key);

export function createKeys(): Keys {
  const bindings: Binding[] = [];
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    // Fields keep their keys, except Escape (a checkbox in a popover still closes it;
    // the date field handles its own Escape first and prevents it).
    if (isTyping(event.target) && event.key !== 'Escape') return;
    const key = normal(event.key);
    for (const b of bindings) {
      if (!b.keys.has(key)) continue;
      if (b.handler(event) === false) continue;
      event.preventDefault();
      return;
    }
  });
  return {
    bind(keys, handler, priority = 0) {
      const binding = { keys: new Set(keys.map(normal)), handler, priority };
      bindings.push(binding);
      bindings.sort((a, b) => b.priority - a.priority);
      return () => {
        const i = bindings.indexOf(binding);
        if (i >= 0) bindings.splice(i, 1);
      };
    },
  };
}
