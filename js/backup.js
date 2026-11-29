import { STORES, getAll, withTransaction } from './db.js';
import { BACKUP_FORMAT_VERSION } from './config.js';
import { isChronoActive } from './chronoService.js';

const DATA_STORES = STORES.filter((s) => s !== 'appState');

async function blobToDataUrl(blob) {
  if (!(blob instanceof Blob)) return blob;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return dataUrl;
  const res = await fetch(dataUrl);
  return res.blob();
}

async function serializeEntity(entity) {
  if (!entity || typeof entity !== 'object') return entity;
  const out = { ...entity };
  if (out.photo instanceof Blob) {
    out.photo = await blobToDataUrl(out.photo);
  }
  return out;
}

async function deserializeEntity(entity) {
  if (!entity || typeof entity !== 'object') return entity;
  const out = { ...entity };
  if (typeof out.photo === 'string' && out.photo.startsWith('data:')) {
    out.photo = await dataUrlToBlob(out.photo);
  }
  return out;
}

export async function exportBackup() {
  const data = {};
  for (const store of DATA_STORES) {
    const rows = await getAll(store);
    data[store] = await Promise.all(rows.map(serializeEntity));
  }

  return {
    format: 'kart-engineer-backup',
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'Kart Engineer',
    data
  };
}

export function downloadBackupJson(backup) {
  const json = JSON.stringify(backup);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const day = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `kart-engineer-backup-${day}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Validate backup structure without writing.
 * @returns {{ ok: true, backup: object } | { ok: false, error: string }}
 */
export function validateBackup(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Fichier invalide.' };
  }
  if (raw.format !== 'kart-engineer-backup') {
    return { ok: false, error: 'Ce fichier n’est pas une sauvegarde Kart Engineer.' };
  }
  if (raw.formatVersion !== BACKUP_FORMAT_VERSION) {
    return {
      ok: false,
      error: `Version de sauvegarde non supportée (${raw.formatVersion}). Attendu : ${BACKUP_FORMAT_VERSION}.`
    };
  }
  if (!raw.data || typeof raw.data !== 'object') {
    return { ok: false, error: 'Structure de données manquante.' };
  }
  for (const store of DATA_STORES) {
    if (raw.data[store] != null && !Array.isArray(raw.data[store])) {
      return { ok: false, error: `Le magasin « ${store} » est invalide.` };
    }
  }
  return { ok: true, backup: raw };
}

/**
 * Atomically replace all domain data with backup contents.
 * Refuses if a chronometer session is active.
 */
export async function importBackup(raw) {
  if (isChronoActive()) {
    return {
      ok: false,
      error: 'Impossible de restaurer pendant un chronométrage actif. Arrête le chrono d’abord.'
    };
  }

  const checked = validateBackup(raw);
  if (!checked.ok) return checked;

  const prepared = {};
  for (const store of DATA_STORES) {
    const rows = checked.backup.data[store] || [];
    prepared[store] = await Promise.all(rows.map(deserializeEntity));
  }

  try {
    for (const store of DATA_STORES) {
      for (const row of prepared[store]) {
        if (!row?.id) {
          return { ok: false, error: `Entrée sans id dans ${store}.` };
        }
      }
    }

    await withTransaction(DATA_STORES, 'readwrite', (stores) => {
      for (const store of DATA_STORES) {
        stores[store].clear();
      }
      for (const store of DATA_STORES) {
        for (const row of prepared[store]) {
          stores[store].put(row);
        }
      }
    });
  } catch (err) {
    console.error(err);
    return {
      ok: false,
      error: err.message || 'Échec de la restauration. Les données existantes ont pu être partiellement affectées — réimporte une sauvegarde valide.'
    };
  }

  return { ok: true };
}

export { DATA_STORES };
