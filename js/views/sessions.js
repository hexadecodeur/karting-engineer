import { getAll } from '../db.js';
import {
  formatDate,
  formatLapTime,
  bestLap,
  formatLapCount,
  getSessionType,
  formatRaceResult,
  isPodium
} from '../models.js';
import { groupLapsBySession } from '../stats.js';
import { escapeHtml } from '../ui.js';
import { thumbImgHtml } from '../photos.js';

const SORT_OPTIONS = [
  { value: 'date-desc', label: 'Date (récente)' },
  { value: 'date-asc', label: 'Date (ancienne)' },
  { value: 'circuit', label: 'Circuit (A→Z)' },
  { value: 'pilot', label: 'Pilote (A→Z)' },
  { value: 'kart', label: 'Kart (A→Z)' }
];

export async function renderSessions(root) {
  const [circuits, pilots, karts, sessions, laps] = await Promise.all([
    getAll('circuits'),
    getAll('pilots'),
    getAll('karts'),
    getAll('sessions'),
    getAll('laps')
  ]);

  circuits.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  pilots.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  karts.sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  const circuitMap = Object.fromEntries(circuits.map((c) => [c.id, c]));
  const pilotMap = Object.fromEntries(pilots.map((p) => [p.id, p]));
  const kartMap = Object.fromEntries(karts.map((k) => [k.id, k]));
  const lapsBySession = groupLapsBySession(laps);

  const state = {
    circuitId: '',
    pilotId: '',
    kartId: '',
    dateFrom: '',
    dateTo: '',
    sessionType: '',
    sort: 'date-desc'
  };

  root.innerHTML = `
    <div class="stack">
      <div>
        <h1>Mes Sessions</h1>
        <p>Toutes les sessions enregistrées sur cet appareil.</p>
      </div>

      <a class="btn btn--block" href="#/session">Nouvelle session</a>

      <details class="filters-panel card">
        <summary class="filters-panel__summary">
          <span class="filters-panel__title">Tri & filtres</span>
          <span class="muted filters-panel__hint" id="filters-hint"></span>
        </summary>
        <div class="form filters-panel__body">
          <div class="field">
            <label for="filter-type">Type</label>
            <select id="filter-type">
              <option value="">Toutes</option>
              <option value="training">Entraînements / Loisirs</option>
              <option value="race">Courses</option>
            </select>
          </div>
          <div class="field">
            <label for="filter-circuit">Circuit</label>
            <select id="filter-circuit">
              <option value="">Tous</option>
              ${circuits
                .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="filter-pilot">Pilote</label>
            <select id="filter-pilot">
              <option value="">Tous</option>
              ${pilots
                .map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="filter-kart">Kart</label>
            <select id="filter-kart">
              <option value="">Tous</option>
              ${karts
                .map((k) => `<option value="${k.id}">${escapeHtml(k.name)}</option>`)
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="filter-sort">Trier par</label>
            <select id="filter-sort">
              ${SORT_OPTIONS.map(
                (o) => `<option value="${o.value}">${escapeHtml(o.label)}</option>`
              ).join('')}
            </select>
          </div>
          <div class="filters-dates">
            <div class="field">
              <label for="filter-date-from">Du</label>
              <input id="filter-date-from" type="date" />
            </div>
            <div class="field">
              <label for="filter-date-to">Au</label>
              <input id="filter-date-to" type="date" />
            </div>
          </div>
          <button type="button" class="btn btn--ghost btn--sm btn--block" id="filters-reset">
            Réinitialiser
          </button>
        </div>
      </details>

      <div class="row row--spread">
        <h2 style="margin:0">Liste</h2>
        <span class="muted" id="sessions-count"></span>
      </div>
      <div id="sessions-list"></div>
    </div>
  `;

  const listEl = root.querySelector('#sessions-list');
  const countEl = root.querySelector('#sessions-count');
  const hintEl = root.querySelector('#filters-hint');
  const typeSelect = root.querySelector('#filter-type');
  const circuitSelect = root.querySelector('#filter-circuit');
  const pilotSelect = root.querySelector('#filter-pilot');
  const kartSelect = root.querySelector('#filter-kart');
  const sortSelect = root.querySelector('#filter-sort');
  const dateFromInput = root.querySelector('#filter-date-from');
  const dateToInput = root.querySelector('#filter-date-to');
  const resetBtn = root.querySelector('#filters-reset');

  function sessionDay(iso) {
    const d = new Date(iso);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function updateHint() {
    const bits = [];
    if (state.sessionType === 'training') bits.push('Entraînements');
    if (state.sessionType === 'race') bits.push('Courses');
    if (state.circuitId) bits.push(circuitMap[state.circuitId]?.name || 'Circuit');
    if (state.pilotId) bits.push(pilotMap[state.pilotId]?.name || 'Pilote');
    if (state.kartId) bits.push(kartMap[state.kartId]?.name || 'Kart');
    if (state.dateFrom || state.dateTo) {
      bits.push(`${state.dateFrom || '…'} → ${state.dateTo || '…'}`);
    }
    const sortLabel = SORT_OPTIONS.find((o) => o.value === state.sort)?.label || 'Date';
    hintEl.textContent = bits.length ? `${bits.join(' · ')} · ${sortLabel}` : sortLabel;
  }

  function filteredSorted() {
    let list = sessions.filter((s) => {
      if (state.sessionType && getSessionType(s) !== state.sessionType) return false;
      if (state.circuitId && s.circuitId !== state.circuitId) return false;
      if (state.pilotId && s.pilotId !== state.pilotId) return false;
      if (state.kartId && s.kartId !== state.kartId) return false;
      const day = sessionDay(s.date);
      if (state.dateFrom && day < state.dateFrom) return false;
      if (state.dateTo && day > state.dateTo) return false;
      return true;
    });

    const nameOf = {
      circuit: (s) => circuitMap[s.circuitId]?.name || '',
      pilot: (s) => pilotMap[s.pilotId]?.name || '',
      kart: (s) => kartMap[s.kartId]?.name || ''
    };

    list = [...list].sort((a, b) => {
      if (state.sort === 'date-asc') {
        return new Date(a.date) - new Date(b.date);
      }
      if (state.sort === 'date-desc') {
        return new Date(b.date) - new Date(a.date);
      }
      const key = state.sort;
      const cmp = nameOf[key](a).localeCompare(nameOf[key](b), 'fr');
      if (cmp !== 0) return cmp;
      return new Date(b.date) - new Date(a.date);
    });

    return list;
  }

  function renderList() {
    const list = filteredSorted();
    countEl.textContent = `${list.length} session${list.length === 1 ? '' : 's'}`;
    updateHint();

    if (!sessions.length) {
      listEl.innerHTML = `
        <div class="empty">
          Aucune session créée.<br />
          <a href="#/session">Lancer une session</a>
        </div>`;
      return;
    }

    if (!list.length) {
      listEl.innerHTML = `<div class="empty">Aucune session ne correspond aux filtres.</div>`;
      return;
    }

    listEl.innerHTML = `<div class="list">${list
      .map((s) => {
        const circuit = circuitMap[s.circuitId]?.name || 'Circuit';
        const pilot = pilotMap[s.pilotId]?.name || 'Pilote';
        const kart = kartMap[s.kartId]?.name || 'Kart';
        const pilotRec = pilotMap[s.pilotId];
        const sessionLaps = lapsBySession.get(s.id) || [];
        const best = bestLap(sessionLaps);
        const lapCount = sessionLaps.length;
        const type = getSessionType(s);
        const typeLabel = type === 'race' ? 'Course' : 'Entraînement';
        const race = formatRaceResult(s);
        return `
          <a class="list-item card--clickable" href="#/session/${s.id}">
            <div class="list-item__main">
              ${thumbImgHtml(pilotRec?.photo, {
                className: 'photo-avatar',
                alt: escapeHtml(pilot),
                shape: pilotRec?.photoShape || 'round'
              })}
              <div class="list-item__text">
                <div class="list-item__title">${escapeHtml(circuit)}</div>
                <div class="list-item__meta">${escapeHtml(pilot)} · ${escapeHtml(kart)}</div>
                <div class="list-item__meta">${formatDate(s.date)} · ${formatLapCount(lapCount)}</div>
                <div class="list-item__meta list-item__meta--tags">
                  <span class="badge badge--type badge--sm">${escapeHtml(typeLabel)}</span>
                  ${
                    race
                      ? `<span class="badge badge--sm ${isPodium(s) ? 'badge--podium' : ''}">${escapeHtml(race)}</span>`
                      : ''
                  }
                </div>
              </div>
            </div>
            <div class="badge">${best ? formatLapTime(best.timeMs) : '—'}</div>
          </a>`;
      })
      .join('')}</div>`;
  }

  function syncStateAndRender() {
    state.sessionType = typeSelect.value;
    state.circuitId = circuitSelect.value;
    state.pilotId = pilotSelect.value;
    state.kartId = kartSelect.value;
    state.sort = sortSelect.value;
    state.dateFrom = dateFromInput.value;
    state.dateTo = dateToInput.value;
    renderList();
  }

  resetBtn.addEventListener('click', () => {
    typeSelect.value = '';
    circuitSelect.value = '';
    pilotSelect.value = '';
    kartSelect.value = '';
    sortSelect.value = 'date-desc';
    dateFromInput.value = '';
    dateToInput.value = '';
    syncStateAndRender();
  });

  [typeSelect, circuitSelect, pilotSelect, kartSelect, sortSelect, dateFromInput, dateToInput].forEach(
    (el) => el.addEventListener('change', syncStateAndRender)
  );

  renderList();
}
