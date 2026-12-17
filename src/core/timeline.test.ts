import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOTAL_DURATION,
  SCENE_BEATS,
  DEFAULT_CAPTION_CUES,
  formatTimecode,
  getSceneAtTime,
  getCaptionAtTime,
  evaluateSpoonStrikeImpulse,
  evaluateFinaleState,
  evaluateCameraRig,
  parseAssetTargetFromFilename,
} from './timeline';

test('formatTimecode formats MM:SS:FF accurately at 60fps', () => {
  assert.equal(formatTimecode(0), '00:00:00');
  assert.equal(formatTimecode(3.5), '00:03:30');
  assert.equal(formatTimecode(12.25), '00:12:15');
  assert.equal(formatTimecode(TOTAL_DURATION), '00:28:30');
  assert.equal(formatTimecode(-4), '00:00:00');
  assert.equal(formatTimecode(999), '00:28:30');
});

test('SCENE_BEATS spans 0.0s to 28.5s contiguously without gaps', () => {
  assert.equal(SCENE_BEATS.length, 6);
  assert.equal(SCENE_BEATS[0].start, 0.0);
  assert.equal(SCENE_BEATS[SCENE_BEATS.length - 1].end, TOTAL_DURATION);
  for (let i = 1; i < SCENE_BEATS.length; i++) {
    assert.equal(SCENE_BEATS[i].start, SCENE_BEATS[i - 1].end);
  }
});

test('getSceneAtTime resolves every boundary cleanly', () => {
  assert.equal(getSceneAtTime(0.0).scene.id, 'hook');
  assert.equal(getSceneAtTime(3.49).scene.id, 'hook');
  assert.equal(getSceneAtTime(3.5).scene.id, 'bed-trick');
  assert.equal(getSceneAtTime(7.5).scene.id, 'decoy-reveal');
  assert.equal(getSceneAtTime(12.0).scene.id, 'vent-crawl');
  assert.equal(getSceneAtTime(17.0).scene.id, 'ocean-raft');
  assert.equal(getSceneAtTime(23.0).scene.id, 'unsolved-mystery');
  assert.equal(getSceneAtTime(28.5).scene.id, 'unsolved-mystery');
});

test('getCaptionAtTime highlights emphasis words at key narrative beats', () => {
  const hookCaption = getCaptionAtTime(2.2, DEFAULT_CAPTION_CUES);
  assert.ok(hookCaption);
  assert.equal(
    hookCaption.cue.segments.some((s) => s.highlight && s.text.includes('STOLEN SPOON')),
    true,
  );

  const decoyCaption = getCaptionAtTime(8.5, DEFAULT_CAPTION_CUES);
  assert.ok(decoyCaption);
  assert.equal(
    decoyCaption.cue.segments.some((s) => s.highlight && s.text.includes('FAKE HEADS')),
    true,
  );

  const raftCaption = getCaptionAtTime(18.5, DEFAULT_CAPTION_CUES);
  assert.ok(raftCaption);
  assert.equal(
    raftCaption.cue.segments.some((s) => s.highlight && s.text.includes('50 RAINCOATS')),
    true,
  );

  const finaleCaption = getCaptionAtTime(27.0, DEFAULT_CAPTION_CUES);
  assert.ok(finaleCaption);
  assert.equal(
    finaleCaption.cue.segments.some((s) => s.highlight && s.text.includes('UNSOLVED')),
    true,
  );
});

test('evaluateSpoonStrikeImpulse peaks at strike timestamps and decays to zero', () => {
  assert.ok(evaluateSpoonStrikeImpulse(0.43) > 0.8);
  assert.equal(evaluateSpoonStrikeImpulse(0.1), 0);
  assert.equal(evaluateSpoonStrikeImpulse(5.0), 0);
});

test('evaluateFinaleState transitions from 5.png to 0.png, freezes searchlight, and triggers UNSOLVED stamp', () => {
  const early = evaluateFinaleState(23.5);
  assert.equal(early.activeSprite, 5);
  assert.equal(early.searchlightFrozen, false);
  assert.equal(early.stampVisible, false);

  const late = evaluateFinaleState(26.5);
  assert.equal(late.activeSprite, 0);
  assert.equal(late.searchlightFrozen, true);
  assert.equal(late.stampVisible, true);
  assert.equal(late.stampScale, 1.0);
});

test('evaluateCameraRig produces finite poses across full timeline', () => {
  for (let t = 0; t <= TOTAL_DURATION; t += 0.5) {
    const pose = evaluateCameraRig(t);
    assert.ok(Number.isFinite(pose.posX));
    assert.ok(Number.isFinite(pose.posY));
    assert.ok(Number.isFinite(pose.posZ));
    assert.ok(pose.posZ > 2.0);
  }
});

test('parseAssetTargetFromFilename maps 0-5 sprites and voiceover audio accurately', () => {
  assert.deepEqual(parseAssetTargetFromFilename('0.png'), { kind: 'sprite', slot: 0 });
  assert.deepEqual(parseAssetTargetFromFilename('4_ad2bf492.png'), { kind: 'sprite', slot: 4 });
  assert.deepEqual(parseAssetTargetFromFilename('voice.mp3'), { kind: 'audio' });
  assert.deepEqual(parseAssetTargetFromFilename('alcatraz_narration.wav'), { kind: 'audio' });
  assert.equal(parseAssetTargetFromFilename('readme.txt'), null);
});
