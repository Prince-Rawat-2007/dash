// IndexedDB cache for user-provided custom .glb models

const DB_NAME = 'wakanda-dash-models';
const STORE_NAME = 'models';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCustomModelBlob(
  key: 'blackPanther' | 'lunaSnow',
  blob: Blob
): Promise<string> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return URL.createObjectURL(blob);
}

export async function loadCustomModelUrl(
  key: 'blackPanther' | 'lunaSnow'
): Promise<string | null> {
  try {
    const db = await openDb();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    if (blob) {
      return URL.createObjectURL(blob);
    }
  } catch {
    // ignore IndexedDB errors
  }

  // Also probe /models/black_panther.glb or /models/luna_snow.glb in public/
  const publicPath =
    key === 'blackPanther' ? '/models/black_panther.glb' : '/models/luna_snow.glb';
  try {
    const res = await fetch(publicPath, { method: 'HEAD' });
    if (res.ok) {
      const ct = res.headers.get('content-type') ?? '';
      if (!ct.includes('text/html')) {
        return publicPath;
      }
    }
  } catch {
    // not present
  }
  return null;
}

export async function clearCustomModel(key: 'blackPanther' | 'lunaSnow'): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
