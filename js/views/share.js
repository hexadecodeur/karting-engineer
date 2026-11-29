import { escapeHtml, showToast } from '../ui.js';
import { resolvePublicUrl, APP_NAME } from '../config.js';
import { drawQrToCanvas } from '../qrcode.js';
import {
  getDeferredInstallPrompt,
  clearDeferredInstallPrompt,
  isInstallAvailable,
  isStandalonePwa
} from '../install.js';

export async function renderShare(root) {
  const resolved = resolvePublicUrl();
  const canShare = typeof navigator.share === 'function';
  const showInstall = isInstallAvailable() && !isStandalonePwa();
  const alreadyInstalled = isStandalonePwa();

  root.innerHTML = `
    <div class="stack">
      <div>
        <a class="muted" href="#/data">← Données</a>
        <h1>Partager ${escapeHtml(APP_NAME)}</h1>
        <p>Diffuse l’application aux pilotes, parents et équipes sur le circuit.</p>
      </div>

      ${
        resolved.url
          ? `<div class="card">
              <h3>Lien</h3>
              <p class="muted" style="word-break:break-all">${escapeHtml(resolved.url)}</p>
              <div class="row" style="margin-top:10px;flex-wrap:wrap">
                ${canShare ? `<button type="button" class="btn" id="btn-native-share">Partager</button>` : ''}
                <button type="button" class="btn btn--secondary" id="btn-copy-link">Copier le lien</button>
              </div>
            </div>
            <div class="card">
              <h3>QR code</h3>
              <p class="muted">Scanne pour ouvrir ${escapeHtml(APP_NAME)}.</p>
              <div class="share-qr"><canvas id="share-qr-canvas" width="200" height="200"></canvas></div>
            </div>`
          : `<div class="card">
              <h3>URL non configurée</h3>
              <p>${escapeHtml(resolved.warning || 'Configure PUBLIC_APP_URL dans js/config.js.')}</p>
            </div>`
      }

      <div class="card">
        <h3>Installation</h3>
        ${
          alreadyInstalled
            ? `<p class="muted">L’application est déjà installée sur cet appareil.</p>`
            : showInstall
              ? `<button type="button" class="btn btn--block" id="btn-share-install">Installer l’application</button>`
              : `<p class="muted">Le bouton d’installation n’est pas disponible sur ce navigateur (ou l’app est déjà installée). Utilise les instructions ci-dessous.</p>`
        }
      </div>

      <div class="card">
        <h3>Android (Chrome)</h3>
        <ol class="muted" style="padding-left:1.2rem;margin:0">
          <li>Ouvre le lien dans Chrome.</li>
          <li>Menu ⋮ → « Installer l’application » ou « Ajouter à l’écran d’accueil ».</li>
          <li>Confirme l’installation.</li>
        </ol>
      </div>

      <div class="card">
        <h3>iOS (Safari)</h3>
        <ol class="muted" style="padding-left:1.2rem;margin:0">
          <li>Ouvre le lien dans Safari.</li>
          <li>Bouton Partager → « Sur l’écran d’accueil ».</li>
          <li>Confirme « Ajouter ».</li>
        </ol>
      </div>
    </div>
  `;

  if (resolved.url) {
    try {
      const canvas = root.querySelector('#share-qr-canvas');
      if (canvas) drawQrToCanvas(canvas, resolved.url, { cellSize: 5, margin: 2 });
    } catch (err) {
      console.warn(err);
      showToast('Impossible de générer le QR code');
    }

    root.querySelector('#btn-copy-link')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(resolved.url);
        showToast('Lien copié');
      } catch {
        showToast('Copie impossible — sélectionne le lien manuellement');
      }
    });

    root.querySelector('#btn-native-share')?.addEventListener('click', async () => {
      try {
        await navigator.share({
          title: APP_NAME,
          text: `${APP_NAME} — ingénieur de piste karting`,
          url: resolved.url
        });
      } catch (err) {
        if (err?.name !== 'AbortError') showToast('Partage annulé ou indisponible');
      }
    });
  }

  root.querySelector('#btn-share-install')?.addEventListener('click', async () => {
    const prompt = getDeferredInstallPrompt();
    if (!prompt) {
      showToast('Installation indisponible');
      return;
    }
    prompt.prompt();
    await prompt.userChoice;
    clearDeferredInstallPrompt();
    showToast('Installation lancée');
    renderShare(root);
  });
}
