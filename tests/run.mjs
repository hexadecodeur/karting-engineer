import {
  parseLapTime,
  formatLapTime,
  formatLapCount,
  parseRaceDetails,
  getSessionType,
  formatRaceResult,
  computeRaceStats,
  formatLapDelta
} from '../js/models.js';
import { computeRestoredElapsed } from '../js/chrono.js';

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    passed += 1;
    console.log(`  OK  ${msg}`);
  } else {
    failed += 1;
    console.error(` FAIL ${msg}`);
  }
}

function assertEq(actual, expected, msg) {
  assert(actual === expected, `${msg} (got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)})`);
}

console.log('parseLapTime');
assertEq(parseLapTime('1:12.345'), 72345, 'm:ss.mmm');
assertEq(parseLapTime('0:48.106'), 48106, 'under one minute');
assertEq(parseLapTime('72.345'), 72345, 'seconds.mmm');
assertEq(parseLapTime('1:70.000'), null, 'invalid seconds');
assertEq(formatLapTime(72345), '1:12.345', 'formatLapTime');

console.log('formatLapCount');
assertEq(formatLapCount(0), '0 tour', 'zero');
assertEq(formatLapCount(1), '1 tour', 'singular');
assertEq(formatLapCount(12), '12 tours', 'plural');

console.log('sessionType / raceDetails');
assertEq(getSessionType({}), 'training', 'missing type => training');
assertEq(getSessionType({ sessionType: 'race' }), 'race', 'race type');
assertEq(parseRaceDetails('training', '10', '2').raceDetails, null, 'training clears raceDetails');
assert(parseRaceDetails('race', '15', '3').ok, 'valid race');
assertEq(parseRaceDetails('race', '15', '3').raceDetails.finishingPosition, 3, 'position');
assert(!parseRaceDetails('race', '0', '').ok, 'participant must be > 0');
assert(!parseRaceDetails('race', '10', '11').ok, 'position <= participants');
assert(parseRaceDetails('race', '10', '').ok, 'race without position');
assertEq(formatRaceResult({ sessionType: 'race', raceDetails: { finishingPosition: 3, participantCount: 15 } }), 'P3/15', 'P3/15');

console.log('computeRaceStats');
{
  const sessions = [
    { sessionType: 'race', raceDetails: { finishingPosition: 1, participantCount: 12 } },
    { sessionType: 'race', raceDetails: { finishingPosition: 2, participantCount: 12 } },
    { sessionType: 'race', raceDetails: { participantCount: 12 } },
    { sessionType: 'training', raceDetails: null }
  ];
  const rs = computeRaceStats(sessions);
  assertEq(rs.racesEntered, 3, 'races entered');
  assertEq(rs.racesWithResult, 2, 'with result');
  assertEq(rs.wins, 1, 'wins');
  assertEq(rs.podiums, 2, 'podiums');
}

console.log('formatLapDelta');
assertEq(formatLapDelta(48106, 48106), 'BEST', 'best');
assertEq(formatLapDelta(48321, 48106), '+0.215', 'delta');

console.log('computeRestoredElapsed');
{
  const now = 1_000_000;
  assertEq(computeRestoredElapsed(5000, now - 30000, 'running', now), 35000, 'running adds wall delta');
  assertEq(computeRestoredElapsed(5000, now - 30000, 'paused', now), 5000, 'paused freezes');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
