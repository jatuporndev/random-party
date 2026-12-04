const store = new Map<string, unknown>();
const byOwner = new WeakMap<object, Map<string, unknown>>();

export function once<T>(key: string, make: () => T): T {
  if (!store.has(key)) store.set(key, make());
  return store.get(key) as T;
}

export function onceFor<T>(owner: object, key: string, make: () => T): T {
  let m = byOwner.get(owner);
  if (!m) byOwner.set(owner, (m = new Map()));
  if (!m.has(key)) m.set(key, make());
  return m.get(key) as T;
}
