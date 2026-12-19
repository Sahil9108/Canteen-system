import type { CanteenDatabase, CanteenStorageAdapter } from '../types';
import { createSeedDatabase } from '../data/seedData';

export const STORAGE_KEY = 'ou_campus_canteen_db_v1';

function isValidDatabase(value: unknown): value is CanteenDatabase {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<CanteenDatabase>;
  return (
    Array.isArray(candidate.menuItems) &&
    Array.isArray(candidate.tables) &&
    Array.isArray(candidate.orders) &&
    Array.isArray(candidate.categories) &&
    Boolean(candidate.settings && typeof candidate.settings === 'object')
  );
}

/**
 * LocalStorage implementation with cross-tab `storage` event syncing.
 * Swap this adapter for Firestore/Supabase implementations later without
 * modifying any React view or context API signatures.
 */
export function createLocalStorageAdapter(): CanteenStorageAdapter {
  const load = (): CanteenDatabase => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isValidDatabase(parsed)) {
          return parsed;
        }
      }
    } catch {
      // Fall through to deterministic seed data if storage is unavailable or corrupted
    }
    const seeded = createSeedDatabase();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    } catch {
      // Ignore quota or privacy mode errors
    }
    return seeded;
  };

  const save = (data: CanteenDatabase): void => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors in restricted preview sessions
    }
  };

  const subscribe = (listener: (data: CanteenDatabase) => void): (() => void) => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const parsed: unknown = JSON.parse(event.newValue);
        if (isValidDatabase(parsed)) {
          listener(parsed);
        }
      } catch {
        // Ignore malformed payloads
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  };

  const reset = (): CanteenDatabase => {
    const seeded = createSeedDatabase();
    save(seeded);
    return seeded;
  };

  return { load, save, subscribe, reset };
}

export const defaultStorageAdapter: CanteenStorageAdapter = createLocalStorageAdapter();
