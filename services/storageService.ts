import { FabricPattern, CollectionContext, CollectionConfig, PatternPlan, SavedCollection, TrendInspiration } from '../types';

const DB_NAME = 'QuiltFlowDB';
const DB_VERSION = 1;
const STORE_SESSION = 'session';
const STORE_COLLECTIONS = 'collections';

export interface ActiveSessionData {
  patterns: FabricPattern[];
  context: CollectionContext | null;
  referenceImage: string | null;
  config: CollectionConfig;
  plannedPlans: PatternPlan[];
  trendResearch: TrendInspiration | null;
  lastUpdated: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;

const getDB = (): Promise<IDBDatabase> => {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this environment'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_SESSION)) {
        db.createObjectStore(STORE_SESSION);
      }
      if (!db.objectStoreNames.contains(STORE_COLLECTIONS)) {
        db.createObjectStore(STORE_COLLECTIONS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      console.error('Failed to open IndexedDB:', request.error);
      reject(request.error);
    };
  });

  return dbPromise;
};

/**
 * Save active working session (patterns, context, image, config) to IndexedDB
 */
export const saveActiveSession = async (sessionData: Omit<ActiveSessionData, 'lastUpdated'>): Promise<void> => {
  try {
    const db = await getDB();
    const tx = db.transaction(STORE_SESSION, 'readwrite');
    const store = tx.objectStore(STORE_SESSION);
    
    const dataToSave: ActiveSessionData = {
      ...sessionData,
      lastUpdated: new Date().toISOString()
    };

    store.put(dataToSave, 'current');
    
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.error('Failed to save active session to IndexedDB:', err);
  }
};

/**
 * Load active working session from IndexedDB
 */
export const loadActiveSession = async (): Promise<ActiveSessionData | null> => {
  try {
    const db = await getDB();
    const tx = db.transaction(STORE_SESSION, 'readonly');
    const store = tx.objectStore(STORE_SESSION);
    const request = store.get('current');

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => {
        resolve(request.result || null);
      };
      tx.onerror = () => {
        reject(tx.error);
      };
    });
  } catch (err) {
    console.error('Failed to load active session from IndexedDB:', err);
    return null;
  }
};

/**
 * Clear current active session from IndexedDB
 */
export const clearActiveSession = async (): Promise<void> => {
  try {
    const db = await getDB();
    const tx = db.transaction(STORE_SESSION, 'readwrite');
    const store = tx.objectStore(STORE_SESSION);
    store.delete('current');
    
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.error('Failed to clear active session:', err);
  }
};

/**
 * Save all saved gallery collections to IndexedDB
 */
export const saveGalleryCollections = async (collections: SavedCollection[]): Promise<void> => {
  try {
    const db = await getDB();
    const tx = db.transaction(STORE_COLLECTIONS, 'readwrite');
    const store = tx.objectStore(STORE_COLLECTIONS);
    
    store.clear();
    for (const item of collections) {
      store.put(item);
    }

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.error('Failed to save gallery collections:', err);
  }
};

/**
 * Load saved gallery collections from IndexedDB
 */
export const loadGalleryCollections = async (): Promise<SavedCollection[]> => {
  try {
    const db = await getDB();
    const tx = db.transaction(STORE_COLLECTIONS, 'readonly');
    const store = tx.objectStore(STORE_COLLECTIONS);
    const request = store.getAll();

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => {
        resolve(request.result || []);
      };
      tx.onerror = () => {
        reject(tx.error);
      };
    });
  } catch (err) {
    console.error('Failed to load gallery collections:', err);
    return [];
  }
};
