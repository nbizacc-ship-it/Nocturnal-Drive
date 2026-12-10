import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatArtistName,
  formatDurationClock,
  parseIso8601DurationSeconds,
  sanitizeTrackText,
} from './youtubeApi';

test('parseIso8601DurationSeconds and formatDurationClock parse YouTube durations accurately', () => {
  assert.equal(parseIso8601DurationSeconds('PT3M42S'), 222);
  assert.equal(parseIso8601DurationSeconds('PT1H02M05S'), 3725);
  assert.equal(parseIso8601DurationSeconds('PT45S'), 45);
  assert.equal(parseIso8601DurationSeconds('invalid'), 0);

  assert.equal(formatDurationClock(222), '3:42');
  assert.equal(formatDurationClock(3725), '1:02:05');
  assert.equal(formatDurationClock(0), '--:--');
});

test('sanitizeTrackText and formatArtistName clean Topic suffixes and control characters', () => {
  assert.equal(formatArtistName('Kavinsky - Topic'), 'Kavinsky');
  assert.equal(sanitizeTrackText('Nightcall\n\t(2024 Remaster)'), 'Nightcall (2024 Remaster)');
  assert.equal(sanitizeTrackText('   '), 'Unknown Track');
});
