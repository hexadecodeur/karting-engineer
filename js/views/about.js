import { escapeHtml } from '../ui.js';
import { APP_NAME, DEVELOPER_NAME, DEVELOPER_URL } from '../config.js';

export async function renderAbout(root) {
  root.innerHTML = `
    <div class="stack about-page">
      <div>
        <a class="muted" href="#/data">← Données</a>
        <h1>À propos de ${escapeHtml(DEVELOPER_NAME)}</h1>
        <p>Une application développée par ${escapeHtml(DEVELOPER_NAME)}.</p>
      </div>

      <div class="card">
        <h2 style="margin-top:0;color:var(--accent)">Vos idées. Nos solutions numériques.</h2>
        <p style="margin:0">${escapeHtml(DEVELOPER_NAME)} conçoit et développe des solutions numériques sur mesure pour les particuliers et les professionnels.</p>
      </div>

      <section>
        <h2>Domaines d’intervention</h2>
        <ul>
          <li>Création de sites web et e-commerce</li>
          <li>Développement d’applications web et mobiles</li>
          <li>Logiciels et outils métier</li>
          <li>Intelligence artificielle et automatisation</li>
          <li>Maintenance et accompagnement numérique</li>
        </ul>
      </section>

      <p class="muted">${escapeHtml(APP_NAME)} illustre une approche locale, mobile-first et orientée usage terrain.</p>

      <a class="btn btn--block btn--xl" href="${escapeHtml(DEVELOPER_URL)}" target="_blank" rel="noopener noreferrer">
        Découvrir ${escapeHtml(DEVELOPER_NAME)}
      </a>
    </div>
  `;
}
