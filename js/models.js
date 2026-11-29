/** Format milliseconds to m:ss.mmm */
export function formatLapTime(ms) {
  if (ms == null || Number.isNaN(ms) || ms < 0) return '—';
  const total = Math.floor(ms);
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

/**
 * Parse lap time string:
 * - "1:12.345"
 * - "72.345"
 * - "72345" (raw ms if integer-looking >= 1000 and no colon/dot?)
 * Prefer explicit formats.
 */
export function parseLapTime(input) {
  if (input == null) return null;
  const raw = String(input).trim().replace(',', '.');
  if (!raw) return null;

  const colon = raw.match(/^(\d+):(\d{1,2})(?:\.(\d{1,3}))?$/);
  if (colon) {
    const min = Number(colon[1]);
    const sec = Number(colon[2]);
    let msPart = colon[3] || '0';
    msPart = msPart.padEnd(3, '0').slice(0, 3);
    if (sec >= 60) return null;
    return min * 60000 + sec * 1000 + Number(msPart);
  }

  const decimal = raw.match(/^(\d+)(?:\.(\d{1,3}))?$/);
  if (decimal) {
    const sec = Number(decimal[1]);
    let msPart = decimal[2] || '0';
    msPart = msPart.padEnd(3, '0').slice(0, 3);
    return sec * 1000 + Number(msPart);
  }

  return null;
}

export function validLaps(laps) {
  return (laps || []).filter((l) => !l.invalidated && l.timeMs > 0);
}

export function bestLap(laps) {
  const list = validLaps(laps);
  if (!list.length) return null;
  return list.reduce((a, b) => (a.timeMs <= b.timeMs ? a : b));
}

export function averageLap(laps) {
  const list = validLaps(laps);
  if (!list.length) return null;
  const sum = list.reduce((acc, l) => acc + l.timeMs, 0);
  return Math.round(sum / list.length);
}

export function stdDevLap(laps) {
  const list = validLaps(laps);
  if (list.length < 2) return null;
  const avg = list.reduce((acc, l) => acc + l.timeMs, 0) / list.length;
  const variance = list.reduce((acc, l) => acc + (l.timeMs - avg) ** 2, 0) / list.length;
  return Math.round(Math.sqrt(variance));
}

export function sessionStats(laps) {
  return {
    count: validLaps(laps).length,
    bestMs: bestLap(laps)?.timeMs ?? null,
    avgMs: averageLap(laps),
    stdMs: stdDevLap(laps)
  };
}

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function monthKey(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

/** @returns {'training'|'race'} */
export function getSessionType(session) {
  return session?.sessionType === 'race' ? 'race' : 'training';
}

export function formatLapDelta(timeMs, bestMs) {
  if (timeMs == null || bestMs == null || timeMs < 0 || bestMs < 0) return '';
  if (timeMs === bestMs) return 'BEST';
  const delta = timeMs - bestMs;
  return `+${(delta / 1000).toFixed(3)}`;
}

export function formatLapCount(n) {
  const count = Number(n) || 0;
  return count <= 1 ? `${count} tour` : `${count} tours`;
}

/**
 * Parse and validate race details from form-like values.
 * @returns {{ ok: true, raceDetails: object|null } | { ok: false, error: string }}
 */
export function parseRaceDetails(sessionType, participantCountRaw, finishingPositionRaw) {
  if (sessionType !== 'race') {
    return { ok: true, raceDetails: null };
  }

  const participantRaw = String(participantCountRaw ?? '').trim();
  const positionRaw = String(finishingPositionRaw ?? '').trim();

  let participantCount = null;
  let finishingPosition = null;

  if (participantRaw !== '') {
    const n = Number(participantRaw);
    if (!Number.isInteger(n) || n < 1) {
      return { ok: false, error: 'Le nombre de karts engagés doit être un entier strictement positif.' };
    }
    participantCount = n;
  }

  if (positionRaw !== '') {
    const n = Number(positionRaw);
    if (!Number.isInteger(n) || n < 1) {
      return { ok: false, error: 'Le classement doit être un entier strictement positif.' };
    }
    finishingPosition = n;
  }

  if (
    finishingPosition != null &&
    participantCount != null &&
    finishingPosition > participantCount
  ) {
    return {
      ok: false,
      error: 'Le classement ne peut pas dépasser le nombre de participants.'
    };
  }

  return {
    ok: true,
    raceDetails: {
      participantCount,
      finishingPosition
    }
  };
}

/** Compact race result label e.g. P3/15 or P3 or null. */
export function formatRaceResult(session) {
  if (getSessionType(session) !== 'race') return null;
  const pos = session.raceDetails?.finishingPosition;
  const total = session.raceDetails?.participantCount;
  if (pos == null) return null;
  if (total != null) return `P${pos}/${total}`;
  return `P${pos}`;
}

export function isPodium(session) {
  const pos = session?.raceDetails?.finishingPosition;
  return pos != null && pos >= 1 && pos <= 3;
}

/**
 * Race result stats for a set of sessions (typically one pilot).
 * Courses without finishingPosition are excluded from averages/rates.
 */
export function computeRaceStats(sessions) {
  const races = (sessions || []).filter((s) => getSessionType(s) === 'race');
  const withResult = races.filter((s) => s.raceDetails?.finishingPosition != null);
  const wins = withResult.filter((s) => s.raceDetails.finishingPosition === 1).length;
  const podiums = withResult.filter((s) => {
    const p = s.raceDetails.finishingPosition;
    return p >= 1 && p <= 3;
  }).length;
  const avgPosition =
    withResult.length > 0
      ? Math.round(
          (withResult.reduce((a, s) => a + s.raceDetails.finishingPosition, 0) /
            withResult.length) *
            10
        ) / 10
      : null;

  return {
    racesEntered: races.length,
    racesWithResult: withResult.length,
    wins,
    podiums,
    avgPosition,
    winRate: withResult.length ? wins / withResult.length : null,
    podiumRate: withResult.length ? podiums / withResult.length : null
  };
}
