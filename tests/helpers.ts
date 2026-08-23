/**
 * In-memory stand-in for chrome.storage.local. The storage module reads
 * `chrome` off the global scope, so tests install this before importing it.
 */
export function installChromeStub(seed: Record<string, unknown> = {}): Record<string, unknown> {
  const memory: Record<string, unknown> = { ...seed };

  (globalThis as unknown as { chrome: unknown }).chrome = {
    storage: {
      local: {
        async get(keys: string | string[]) {
          const wanted = Array.isArray(keys) ? keys : [keys];
          const result: Record<string, unknown> = {};

          for (const key of wanted) {
            if (key in memory) {
              result[key] = memory[key];
            }
          }

          return result;
        },
        async set(items: Record<string, unknown>) {
          Object.assign(memory, items);
        },
        async remove(keys: string | string[]) {
          for (const key of Array.isArray(keys) ? keys : [keys]) {
            delete memory[key];
          }
        }
      }
    }
  };

  return memory;
}
