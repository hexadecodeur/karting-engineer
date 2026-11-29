import { Chronometer } from './chrono.js';
import { getById, put, remove, createId, getByIndex } from './db.js';

const CHRONO_STATE_ID = 'chrono';
const DRAFT_DEBOUNCE_MS = 300;
const MIN_LAP_MS = 50;

const chrono = new Chronometer();

let sessionId = null;
let currentLapNumber = 1;
let draftNote = '';
let listenersBound = false;
let persistChain = Promise.resolve();
let draftTimer = null;
let uiSync = null;
let splitBusy = false;
let pendingFailedLaps = [];
let restoredToast = false;

function isActiveState(state) {
  return state === 'running' || state === 'paused';
}

export function isChronoActive() {
  return isActiveState(chrono.state) && !!sessionId;
}

export function getActiveSessionId() {
  return isChronoActive() ? sessionId : null;
}

export function getChronometer() {
  return chrono;
}

export function getDraftNote() {
  return draftNote;
}

export function getPendingFailedLaps() {
  return [...pendingFailedLaps];
}

function buildPersistRecord() {
  const snap = chrono.getSnapshot();
  return {
    id: CHRONO_STATE_ID,
    sessionId,
    state: snap.state,
    elapsedMs: snap.elapsedMs,
    lapMs: snap.lapMs,
    wallSavedAt: snap.wallSavedAt,
    currentLapNumber,
    draftNote,
    updatedAt: Date.now()
  };
}

function enqueuePersist(clear = false) {
  persistChain = persistChain
    .then(async () => {
      if (clear || !sessionId || chrono.state === 'idle') {
        await remove('appState', CHRONO_STATE_ID).catch(() => {});
        return;
      }
      await put('appState', buildPersistRecord());
    })
    .catch((err) => {
      console.warn('Chrono persist failed', err);
    });
  return persistChain;
}

export function persistNow() {
  return enqueuePersist(false);
}

async function clearPersisted() {
  sessionId = null;
  currentLapNumber = 1;
  draftNote = '';
  await enqueuePersist(true);
}

function emitUi() {
  if (!uiSync) return;
  uiSync({
    totalMs: chrono.getElapsed(),
    lapMs: chrono.getLapElapsed(),
    running: chrono.state === 'running',
    paused: chrono.state === 'paused',
    state: chrono.state,
    draftNote,
    sessionId,
    currentLapNumber
  });
}

chrono.onTick = () => emitUi();

function onVisibilityChange() {
  if (document.visibilityState === 'hidden') {
    if (isChronoActive()) enqueuePersist(false);
    return;
  }
  // visible
  if (chrono.state === 'running') {
    // Re-emit immediately; performance.now() already advanced while frozen.
    chrono.refreshWakeLock();
    emitUi();
    enqueuePersist(false);
  } else if (chrono.state === 'paused') {
    emitUi();
  }
}

function onPageHide() {
  if (isChronoActive()) {
    // Best-effort synchronous-style persist kick
    enqueuePersist(false);
  }
}

function onPageShow() {
  if (chrono.state === 'running') {
    chrono.refreshWakeLock();
    emitUi();
  }
}

function onBeforeUnload(e) {
  if (!isChronoActive()) return;
  enqueuePersist(false);
  e.preventDefault();
  e.returnValue = '';
}

export function ensureLifecycleListeners() {
  if (listenersBound) return;
  listenersBound = true;
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);
  window.addEventListener('beforeunload', onBeforeUnload);
}

export function bindUi(syncFn) {
  uiSync = syncFn;
  emitUi();
}

export function unbindUi() {
  uiSync = null;
}

async function refreshLapNumber(sid) {
  const existing = await getByIndex('laps', 'bySession', sid);
  currentLapNumber = existing.length + 1;
}

/**
 * Attach service to a session view. Does not reset an in-progress chrono for the same session.
 */
export async function attachSession(sid) {
  ensureLifecycleListeners();

  if (sessionId === sid && isActiveState(chrono.state)) {
    emitUi();
    return { restored: false, continued: true };
  }

  if (sessionId && sessionId !== sid && isActiveState(chrono.state)) {
    // Another session's chrono is active — keep it; do not steal.
    return { restored: false, continued: false, blockedBy: sessionId };
  }

  if (!isActiveState(chrono.state) || sessionId !== sid) {
    chrono.reset();
    sessionId = sid;
    draftNote = '';
    await refreshLapNumber(sid);
    await enqueuePersist(true);
  }

  emitUi();
  return { restored: false, continued: false };
}

export async function detachSessionView() {
  unbindUi();
  // Keep chrono running in background; only persist.
  if (isChronoActive()) await enqueuePersist(false);
}

export async function loadAndRestore() {
  ensureLifecycleListeners();
  const saved = await getById('appState', CHRONO_STATE_ID);
  if (!saved || !saved.sessionId || saved.state === 'idle') {
    return null;
  }

  const session = await getById('sessions', saved.sessionId);
  if (!session) {
    await remove('appState', CHRONO_STATE_ID).catch(() => {});
    return null;
  }

  sessionId = saved.sessionId;
  currentLapNumber = saved.currentLapNumber || 1;
  draftNote = saved.draftNote || '';
  chrono.restoreFromSnapshot({
    state: saved.state,
    elapsedMs: saved.elapsedMs,
    lapMs: saved.lapMs,
    wallSavedAt: saved.wallSavedAt
  });
  restoredToast = true;
  await enqueuePersist(false);
  return {
    sessionId: saved.sessionId,
    state: chrono.state,
    draftNote
  };
}

export function consumeRestoredFlag() {
  const v = restoredToast;
  restoredToast = false;
  return v;
}

export function startOrToggle() {
  if (!sessionId) return;
  chrono.togglePause();
  enqueuePersist(false);
  emitUi();
}

export function setDraftNote(value) {
  draftNote = String(value || '').slice(0, 300);
  emitUi();
  if (draftTimer) clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    draftTimer = null;
    if (isChronoActive()) enqueuePersist(false);
  }, DRAFT_DEBOUNCE_MS);
}

async function writeLap(sid, timeMs, notes, lapNumber) {
  const lap = {
    id: createId(),
    sessionId: sid,
    lapNumber,
    timeMs: Math.round(timeMs),
    source: 'chrono',
    notes: notes || '',
    invalidated: false
  };
  await put('laps', lap);
  return lap;
}

/**
 * Split: capture time + note sync, advance lap immediately, persist lap async.
 * @returns {{ timeMs: number, notes: string, lapNumber: number } | null}
 */
export function split() {
  if (splitBusy || chrono.state !== 'running' || !sessionId) return null;
  if (chrono.getLapElapsed() < MIN_LAP_MS) return null;
  splitBusy = true;
  try {
    const notes = draftNote;
    const timeMs = chrono.split();
    if (timeMs == null || timeMs < MIN_LAP_MS) {
      return null;
    }
    const lapNumber = currentLapNumber;
    currentLapNumber += 1;
    const capturedNote = notes;
    enqueuePersist(false);
    emitUi();

    const sid = sessionId;
    persistChain = persistChain.then(async () => {
      try {
        await writeLap(sid, timeMs, capturedNote, lapNumber);
        // Clear draft only after confirmed write, and only if unchanged
        if (draftNote === capturedNote) {
          draftNote = '';
          emitUi();
          await put('appState', buildPersistRecord()).catch(() => {});
        }
      } catch (err) {
        console.error('Lap save failed', err);
        pendingFailedLaps.push({ sessionId: sid, timeMs, notes: capturedNote, lapNumber });
        throw err;
      }
    });

    return { timeMs, notes: capturedNote, lapNumber };
  } finally {
    // Allow next split on next tick to avoid double-tap duplicates
    queueMicrotask(() => {
      splitBusy = false;
    });
  }
}

/**
 * Stop: may record last lap with note, then clear persisted state.
 * @returns {{ timeMs: number, notes: string, lapNumber: number } | null}
 */
export function stop() {
  if (!sessionId) {
    chrono.stop();
    emitUi();
    return null;
  }
  if (splitBusy) return null;
  splitBusy = true;
  try {
    const notes = draftNote;
    const last = chrono.stop();
    const result =
      last != null && last >= MIN_LAP_MS
        ? { timeMs: last, notes, lapNumber: currentLapNumber }
        : null;

    if (result) {
      const sid = sessionId;
      const lapNumber = currentLapNumber;
      currentLapNumber += 1;
      persistChain = persistChain.then(async () => {
        try {
          await writeLap(sid, result.timeMs, notes, lapNumber);
        } catch (err) {
          console.error('Lap save failed', err);
          pendingFailedLaps.push({
            sessionId: sid,
            timeMs: result.timeMs,
            notes,
            lapNumber
          });
          throw err;
        }
      });
    }

    draftNote = '';
    const sid = sessionId;
    sessionId = null;
    currentLapNumber = 1;
    enqueuePersist(true);
    emitUi();
    return result;
  } finally {
    queueMicrotask(() => {
      splitBusy = false;
    });
  }
}

export async function resetAndClear() {
  chrono.reset();
  await clearPersisted();
  emitUi();
}

export async function retryFailedLaps() {
  const queue = [...pendingFailedLaps];
  pendingFailedLaps = [];
  for (const item of queue) {
    try {
      await writeLap(item.sessionId, item.timeMs, item.notes, item.lapNumber);
    } catch (err) {
      pendingFailedLaps.push(item);
      throw err;
    }
  }
}

/** Wait for pending lap writes (and persist). */
export function flush() {
  return persistChain;
}
