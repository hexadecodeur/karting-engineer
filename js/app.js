import { initDb } from './db.js';
import { escapeHtml, setNavigateHandler, showToast, navigate } from './ui.js';
import { revokeAllPhotoUrls } from './photos.js';
import { renderHome } from './views/home.js';
import { renderData } from './views/data.js';
import { renderCircuits } from './views/circuits.js';
import { renderPilots } from './views/pilots.js';
import { renderKarts } from './views/karts.js';
import { renderSession } from './views/session.js';
import { renderSessions } from './views/sessions.js';
import { renderStats } from './views/stats.js';
import { renderLegal } from './views/legal.js';
import { renderAbout } from './views/about.js';
import { renderShare } from './views/share.js';
import * as chronoService from './chronoService.js';
import { setupInstallUi } from './install.js';

const viewEl = document.getElementById('view');
const installBtn = document.getElementById('install-btn');
let swUpdatePending = false;

function parseRoute() {
  const raw = (location.hash || '#/').replace(/^#/, '') || '/';
  const path = raw.startsWith('/') ? raw : `/${raw}`;
  const parts = path.split('/').filter(Boolean);

  if (parts.length === 0) return { name: 'home', params: {} };
  if (parts[0] === 'data') return { name: 'data', params: {} };
  if (parts[0] === 'circuits') return { name: 'circuits', params: {} };
  if (parts[0] === 'pilots') return { name: 'pilots', params: {} };
  if (parts[0] === 'karts') return { name: 'karts', params: { kartId: parts[1] || null } };
  if (parts[0] === 'stats') return { name: 'stats', params: {} };
  if (parts[0] === 'sessions') return { name: 'sessions', params: {} };
  if (parts[0] === 'session') {
    return { name: 'session', params: { sessionId: parts[1] || null } };
  }
  if (parts[0] === 'legal') return { name: 'legal', params: {} };
  if (parts[0] === 'about') return { name: 'about', params: {} };
  if (parts[0] === 'share') return { name: 'share', params: {} };
  return { name: 'home', params: {} };
}

function updateNav(route) {
  const map = {
    home: '/',
    session: '/session',
    sessions: '/sessions',
    stats: '/stats',
    data: '/data',
    circuits: '/data',
    pilots: '/data',
    karts: '/data',
    legal: '/data',
    about: '/data',
    share: '/data'
  };
  const active = map[route.name] || '/';
  document.querySelectorAll('.bottom-nav__item').forEach((a) => {
    a.classList.toggle('is-active', a.dataset.route === active);
  });
}

async function route() {
  const r = parseRoute();
  updateNav(r);
  chronoService.unbindUi();
  if (chronoService.isChronoActive()) {
    chronoService.persistNow();
  }
  revokeAllPhotoUrls();
  viewEl.innerHTML = '<p class="muted">Chargement…</p>';

  try {
    switch (r.name) {
      case 'home':
        await renderHome(viewEl);
        break;
      case 'data':
        await renderData(viewEl);
        break;
      case 'circuits':
        await renderCircuits(viewEl);
        break;
      case 'pilots':
        await renderPilots(viewEl);
        break;
      case 'karts':
        await renderKarts(viewEl, r.params);
        break;
      case 'session':
        await renderSession(viewEl, r.params);
        break;
      case 'sessions':
        await renderSessions(viewEl);
        break;
      case 'stats':
        await renderStats(viewEl);
        break;
      case 'legal':
        await renderLegal(viewEl);
        break;
      case 'about':
        await renderAbout(viewEl);
        break;
      case 'share':
        await renderShare(viewEl);
        break;
      default:
        await renderHome(viewEl);
    }
  } catch (err) {
    console.error(err);
    viewEl.innerHTML = `<div class="empty">Erreur : ${escapeHtml(err.message || String(err))}</div>`;
  }
}

function registerSw() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('SW registration failed', err);
    });
  });

  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    if (chronoService.isChronoActive()) {
      swUpdatePending = true;
      showToast('Mise à jour prête — sera appliquée après le chronomètre');
      return;
    }
    // Soft hint only; avoid forced reload during active use
    if (swUpdatePending) {
      swUpdatePending = false;
    }
  });
}

async function boot() {
  await initDb();
  chronoService.ensureLifecycleListeners();
  const restored = await chronoService.loadAndRestore();
  setupInstallUi(installBtn);
  registerSw();
  setNavigateHandler(route);
  window.addEventListener('hashchange', route);
  await route();

  if (restored?.sessionId) {
    chronoService.consumeRestoredFlag();
    showToast('Session de chronométrage restaurée');
    const current = parseRoute();
    if (current.name !== 'session' || current.params.sessionId !== restored.sessionId) {
      navigate(`#/session/${restored.sessionId}`);
    }
  }
}

boot();
