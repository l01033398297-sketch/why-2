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
  evaluateExcavationCrackProgress,
  evaluateGuardPatrolState,
  evaluatePipeClimbState,
  evaluateRooftopState,
  evaluateBayRouteMapState,
  evaluateFinaleState,
  evaluateCameraRig,
  parseAssetTargetFromFilename,
} from './timeline';

test('formatTimecode formats MM:SS:FF accurately at 30fps default and 60fps', () => {
  assert.equal(formatTimecode(0), '00:00:00');
  assert.equal(formatTimecode(3.5), '00:03:15');
  assert.equal(formatTimecode(3.5, 60), '00:03:30');
  assert.equal(formatTimecode(TOTAL_DURATION), '00:34:00');
  assert.equal(formatTimecode(-4), '00:00:00');
  assert.equal(formatTimecode(999), '00:34:00');
});

test('SCENE_BEATS spans 0.0s to 34.0s across 8 contiguous cutaway beats', () => {
  assert.equal(SCENE_BEATS.length, 8);
  assert.equal(SCENE_BEATS[0].start, 0.0);
  assert.equal(SCENE_BEATS[SCENE_BEATS.length - 1].end, TOTAL_DURATION);
  for (let i = 1; i < SCENE_BEATS.length; i++) {
    assert.equal(SCENE_BEATS[i].start, SCENE_BEATS[i - 1].end);
  }
});

test('getSceneAtTime resolves every 8-beat boundary accurately', () => {
  assert.equal(getSceneAtTime(0.0).scene.id, 'hook-excavation');
  assert.equal(getSceneAtTime(3.5).scene.id, 'guard-patrol');
  assert.equal(getSceneAtTime(8.0).scene.id, 'decoy-callouts');
  assert.equal(getSceneAtTime(12.0).scene.id, 'vent-crawl');
  assert.equal(getSceneAtTime(16.0).scene.id, 'pipe-climb');
  assert.equal(getSceneAtTime(21.0).scene.id, 'rooftop-raincoats');
  assert.equal(getSceneAtTime(25.5).scene.id, 'bay-route-map');
  assert.equal(getSceneAtTime(30.5).scene.id, 'unsolved-finale');
  assert.equal(getSceneAtTime(34.0).scene.id, 'unsolved-finale');
});

test('rapid 1-2 word captions highlight viral power words across the 34s script', () => {
  const hook = getCaptionAtTime(3.0, DEFAULT_CAPTION_CUES);
  assert.ok(hook?.cue.segments.some((s) => s.highlight && s.text.includes('STOLEN SPOON')));

  const decoy = getCaptionAtTime(9.8, DEFAULT_CAPTION_CUES);
  assert.ok(decoy?.cue.segments.some((s) => s.highlight && s.text.includes('FAKE HEADS')));

  const climb = getCaptionAtTime(16.5, DEFAULT_CAPTION_CUES);
  assert.ok(climb?.cue.segments.some((s) => s.highlight && s.text.includes('30 FEET')));

  const roof = getCaptionAtTime(21.5, DEFAULT_CAPTION_CUES);
  assert.ok(roof?.cue.segments.some((s) => s.highlight && s.text.includes('50 RAINCOATS')));

  const alertBodies = getCaptionAtTime(32.1, DEFAULT_CAPTION_CUES);
  assert.ok(alertBodies?.cue.segments.some((s) => s.alert && s.text.includes('ZERO BODIES')));

  const question = getCaptionAtTime(33.4, DEFAULT_CAPTION_CUES);
  assert.ok(question?.cue.segments.some((s) => s.highlight && s.text.includes('DID THEY SURVIVE?')));
});

test('Beat 1 excavation impulse and crack progression grow monotonically across strikes', () => {
  assert.ok(evaluateSpoonStrikeImpulse(0.29) > 0.8);
  assert.equal(evaluateSpoonStrikeImpulse(4.5), 0);
  assert.ok(evaluateExcavationCrackProgress(3.3) > evaluateExcavationCrackProgress(0.5));
});

test('Beat 2 guard patrol walks in, questions with ?, gets fooled with check, and struts away', () => {
  const enter = evaluateGuardPatrolState(3.7);
  const question = evaluateGuardPatrolState(5.25);
  const fooled = evaluateGuardPatrolState(6.6);
  const exit = evaluateGuardPatrolState(7.85);

  assert.equal(enter.active, true);
  assert.ok(question.questionBubble > 0.5);
  assert.equal(question.checkBubble, 0);
  assert.ok(fooled.checkBubble > 0.5);
  assert.ok(exit.guardX > fooled.guardX);
});

test('Beats 5, 6, 7 evaluators progress cleanly across pipe climb, 50 raincoats, and aerial map', () => {
  const climbEarly = evaluatePipeClimbState(17.1);
  const climbTop = evaluatePipeClimbState(20.1);
  assert.equal(climbEarly.floorIndex, 1);
  assert.equal(climbTop.floorIndex, 3);
  assert.ok(climbTop.climbY > climbEarly.climbY);

  const roofMid = evaluateRooftopState(23.8);
  assert.equal(roofMid.raincoatCount, 50);
  const roofDrop = evaluateRooftopState(25.2);
  assert.ok(roofDrop.drainpipeSwoop > 0.5);

  const bayMap = evaluateBayRouteMapState(29.8);
  assert.ok(bayMap.aerialPull > 0.7);
  assert.ok(bayMap.routeProgress > 0.7);
  assert.equal(bayMap.showDistanceTag, true);
});

test('Beat 8 finale cuts from empty bay to smirking 0.png, slams UNSOLVED, shows DID THEY SURVIVE?, and whips to loop', () => {
  const emptyBay = evaluateFinaleState(31.0);
  assert.equal(emptyBay.phase, 'empty-bay');
  assert.equal(emptyBay.stampVisible, false);

  const stamp = evaluateFinaleState(32.9);
  assert.equal(stamp.phase, 'smirk-stamp');
  assert.equal(stamp.activeSprite, 0);
  assert.equal(stamp.searchlightFrozen, true);
  assert.equal(stamp.stampVisible, true);
  assert.equal(stamp.questionCalloutVisible, true);

  const loopEnd = evaluateFinaleState(33.9);
  assert.ok(loopEnd.loopWhipProgress > 0.7);
});

test('evaluateCameraRig produces finite poses across entire 34.0s cutaway timeline', () => {
  for (let t = 0; t <= TOTAL_DURATION; t += 0.25) {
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
  assert.equal(parseAssetTargetFromFilename('readme.txt'), null);
});
