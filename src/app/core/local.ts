// Small, failure-proof wrappers around localStorage (private modes and quotas can throw).
export function readLocal<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function clearLocal(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}
