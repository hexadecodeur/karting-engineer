import { escapeHtml } from '../ui.js';
import { APP_NAME, DEVELOPER_NAME, DEVELOPER_URL } from '../config.js';

export async function renderLegal(root) {
  root.innerHTML = `
    <div class="stack legal-page">
      <div>
        <a class="muted" href="#/data">← Données</a>
        <h1>Mentions légales & confidentialité</h1>
        <p>Informations relatives à ${escapeHtml(APP_NAME)}. Cette page est fournie à titre informatif et n’a pas été validée par un conseil juridique.</p>
      </div>

      <section>
        <h2>Éditeur</h2>
        <p><strong>${escapeHtml(APP_NAME)}</strong> est développée par <strong>${escapeHtml(DEVELOPER_NAME)}</strong>.</p>
        <p>Site : <a href="${escapeHtml(DEVELOPER_URL)}" target="_blank" rel="noopener noreferrer">${escapeHtml(DEVELOPER_URL)}</a></p>
        <div class="legal-placeholder">À compléter : forme juridique, SIRET / numéro d’immatriculation, adresse postale de l’éditeur.</div>
      </section>

      <section>
        <h2>Contact</h2>
        <p>Pour toute question relative à l’application, contactez ${escapeHtml(DEVELOPER_NAME)} via le site <a href="${escapeHtml(DEVELOPER_URL)}" target="_blank" rel="noopener noreferrer">${escapeHtml(DEVELOPER_URL)}</a>.</p>
        <div class="legal-placeholder">À compléter : adresse e-mail de contact dédiée, éventuelle adresse postale.</div>
      </section>

      <section>
        <h2>Hébergeur</h2>
        <p>L’application est une Progressive Web App (PWA) pouvant être servie depuis l’hébergement choisi par l’éditeur.</p>
        <div class="legal-placeholder">À compléter : nom de l’hébergeur, raison sociale, adresse, coordonnées (selon le déploiement de production).</div>
      </section>

      <section>
        <h2>Propriété intellectuelle</h2>
        <p>${escapeHtml(APP_NAME)}, son interface, ses textes et ses éléments graphiques sont la propriété de ${escapeHtml(DEVELOPER_NAME)}, sauf mention contraire. Toute reproduction non autorisée est interdite.</p>
      </section>

      <section>
        <h2>Conditions d’utilisation</h2>
        <p>${escapeHtml(APP_NAME)} est destinée à la gestion personnelle de sessions de karting, au chronométrage manuel et à l’analyse de performances.</p>
        <ul>
          <li>L’utilisateur est responsable de l’usage qu’il fait de l’application et des données saisies.</li>
          <li>Le chronométrage est manuel et approximatif : il ne remplace pas un système officiel de chronométrage de compétition.</li>
          <li>Les résultats de course saisis manuellement n’ont aucune valeur officielle.</li>
        </ul>
      </section>

      <section>
        <h2>Limites de responsabilité</h2>
        <p>${escapeHtml(DEVELOPER_NAME)} ne saurait être tenu responsable des décisions techniques, sportives ou organisationnelles prises sur la base des informations affichées par l’application, ni des pertes de données liées au navigateur, à l’appareil ou à une suppression utilisateur.</p>
      </section>

      <section>
        <h2>Stockage local des données</h2>
        <p>Les données de l’application (circuits, pilotes, karts, réglages, sessions, tours, notes, photographies, état éventuel du chronomètre) sont stockées localement dans le navigateur via <strong>IndexedDB</strong>.</p>
        <p>Aucun compte utilisateur n’est requis. Aucune synchronisation cloud n’est fournie par défaut. Les données restent sur l’appareil tant qu’elles ne sont pas exportées par l’utilisateur.</p>
      </section>

      <section>
        <h2>Confidentialité et données personnelles</h2>
        <p>Les informations saisies (noms de pilotes, photos, notes, etc.) sont conservées localement. ${escapeHtml(DEVELOPER_NAME)} n’y a pas accès via un serveur d’application dédié.</p>
        <p>La suppression des données du navigateur (cache, stockage de site) ou l’utilisation de la fonction de restauration destructive peut entraîner la perte définitive de ces informations.</p>
      </section>

      <section>
        <h2>Géolocalisation</h2>
        <p>Sur demande explicite de l’utilisateur (« Météo GPS »), l’application peut utiliser la géolocalisation du navigateur pour obtenir la position approximative de l’appareil.</p>
        <p>Les coordonnées latitude / longitude sont alors transmises au service météorologique Open-Meteo afin de récupérer les conditions actuelles. Ces coordonnées peuvent être enregistrées localement avec la session concernée.</p>
      </section>

      <section>
        <h2>Services tiers</h2>
        <ul>
          <li><strong>Open-Meteo</strong> (<code>api.open-meteo.com</code>) : consultation météo ; transmission des coordonnées GPS lorsque la météo GPS est utilisée.</li>
          <li><strong>Chart.js</strong> : bibliothèque de graphiques chargée depuis les ressources de l’application (usage local / hors ligne une fois mise en cache).</li>
        </ul>
        <p>Aucun outil d’analytics publicitaire, de tracking marketing additionnel ou de compte utilisateur distant n’est intégré dans l’application.</p>
      </section>

      <section>
        <h2>Suppression des données</h2>
        <p>Vous pouvez supprimer des entités une par une dans l’application, exporter puis restaurer une sauvegarde, ou effacer les données du site via les paramètres de votre navigateur. Cette dernière action est irréversible.</p>
      </section>

      <div class="legal-placeholder">
        Page non juridiquement validée. Complétez les placeholders (éditeur, contact, hébergeur) avant une diffusion publique large.
      </div>
    </div>
  `;
}
