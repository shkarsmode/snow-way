/** A stand-in for the browser's storage: import it before the game. */
export const store = new Map<string, string>();

(globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string): string | null => store.get(k) ?? null,
    setItem: (k: string, v: string): void => void store.set(k, v),
    removeItem: (k: string): void => void store.delete(k),
} as Storage;
