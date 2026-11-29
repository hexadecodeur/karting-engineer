import { confirmAction, escapeHtml, showToast } from '../ui.js';
import { exportBackup, downloadBackupJson, importBackup, validateBackup } from '../backup.js';
import { isChronoActive } from '../chronoService.js';

export async function renderData(root) {
  root.innerHTML = `
    <div class="stack">
      <div>
        <h1>Données</h1>
        <p>Gère tes circuits, pilotes, karts, sauvegardes et infos légales.</p>
      </div>

      <a class="list-item card--clickable" href="#/circuits" style="text-decoration:none;color:inherit">
        <div>
          <div class="list-item__title">Circuits</div>
          <div class="list-item__meta">Créer et sélectionner des pistes</div>
        </div>
        <span class="muted">›</span>
      </a>

      <a class="list-item card--clickable" href="#/pilots" style="text-decoration:none;color:inherit">
        <div>
          <div class="list-item__title">Pilotes</div>
          <div class="list-item__meta">Nom, âge, poids, taille</div>
        </div>
        <span class="muted">›</span>
      </a>

      <a class="list-item card--clickable" href="#/karts" style="text-decoration:none;color:inherit">
        <div>
          <div class="list-item__title">Karts & réglages</div>
          <div class="list-item__meta">Pressions, essence, ballast</div>
        </div>
        <span class="muted">›</span>
      </a>

      <h2 style="margin-top:8px">Partage & infos</h2>

      <a class="list-item card--clickable" href="#/share" style="text-decoration:none;color:inherit">
        <div>
          <div class="list-item__title">Partager Kart Engineer</div>
          <div class="list-item__meta">Lien, QR code, installation PWA</div>
        </div>
        <span class="muted">›</span>
      </a>

      <a class="list-item card--clickable" href="#/about" style="text-decoration:none;color:inherit">
        <div>
          <div class="list-item__title">À propos de Hexa Décodeur</div>
          <div class="list-item__meta">Le développeur de l’application</div>
        </div>
        <span class="muted">›</span>
      </a>

      <a class="list-item card--clickable" href="#/legal" style="text-decoration:none;color:inherit">
        <div>
          <div class="list-item__title">Mentions légales & confidentialité</div>
          <div class="list-item__meta">Éditeur, données locales, services tiers</div>
        </div>
        <span class="muted">›</span>
      </a>

      <h2 style="margin-top:8px">Sauvegarde</h2>

      <div class="card">
        <p class="muted" style="margin-top:0">Exporte ou restaure toutes tes données (circuits, pilotes, karts, sessions, tours, photos…).</p>
        <div class="row" style="flex-wrap:wrap;gap:8px">
          <button type="button" class="btn" id="btn-export">Exporter JSON</button>
          <button type="button" class="btn btn--secondary" id="btn-import">Restaurer…</button>
        </div>
        <input type="file" id="import-file" accept="application/json,.json" class="hidden" />
        <p id="backup-status" class="muted" style="margin:10px 0 0;font-size:0.85rem"></p>
      </div>
    </div>
  `;

  const status = root.querySelector('#backup-status');
  const fileInput = root.querySelector('#import-file');

  root.querySelector('#btn-export').addEventListener('click', async () => {
    try {
      status.textContent = 'Export en cours…';
      const backup = await exportBackup();
      downloadBackupJson(backup);
      status.textContent = `Export terminé (${backup.exportedAt}).`;
      showToast('Sauvegarde téléchargée');
    } catch (err) {
      console.error(err);
      status.textContent = 'Échec de l’export.';
      showToast('Échec de l’export');
    }
  });

  root.querySelector('#btn-import').addEventListener('click', () => {
    if (isChronoActive()) {
      showToast('Arrête le chronomètre avant une restauration');
      return;
    }
    fileInput.click();
  });

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;

    try {
      status.textContent = 'Lecture du fichier…';
      const text = await file.text();
      let raw;
      try {
        raw = JSON.parse(text);
      } catch {
        status.textContent = 'Fichier JSON illisible.';
        showToast('JSON invalide');
        return;
      }

      const checked = validateBackup(raw);
      if (!checked.ok) {
        status.textContent = checked.error;
        showToast(checked.error);
        return;
      }

      const ok = confirmAction(
        'ATTENTION : la restauration remplacera TOUTES les données actuelles de Kart Engineer sur cet appareil. Continuer ?'
      );
      if (!ok) {
        status.textContent = 'Restauration annulée.';
        return;
      }

      status.textContent = 'Restauration en cours…';
      const result = await importBackup(raw);
      if (!result.ok) {
        status.textContent = result.error;
        showToast(result.error);
        return;
      }
      status.textContent = 'Restauration réussie.';
      showToast('Données restaurées');
    } catch (err) {
      console.error(err);
      status.textContent = 'Échec de la restauration.';
      showToast('Échec de la restauration');
    }
  });
}
