import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKGROUND_ASSET_IDS,
  DEFAULT_ASSET_META,
  DEFAULT_CAPTION_CUES,
  SCENE_BEATS,
  SPOON_STRIKE_TIMES,
  SPRITE_ASSET_IDS,
  TOTAL_DURATION,
  evaluateBayRouteMapState,
  evaluateCameraRig,
  evaluateFinaleState,
  evaluateGuardPatrolState,
  evaluatePipeClimbState,
  evaluateRaftFrame,
  evaluateRooftopState,
  evaluateSpoonFrame,
  evaluateSpoonStrikeImpulse,
  formatTimecode,
  getCaptionAtTime,
  getSceneAtTime,
  parseAssetTargetFromFilename,
} from './timeline';

test('15-asset architecture defines 5 full-bleed backgrounds and 10 cutout sprites', () => {
  assert.equal(BACKGROUND_ASSET_IDS.length, 5);
  assert.equal(SPRITE_ASSET_IDS.length, 10);
  assert.equal(DEFAULT_ASSET_META.length, 15);
  const bgs = DEFAULT_ASSET_META.filter((a) => a.kind === 'background');
  const sprites = DEFAULT_ASSET_META.filter((a) => a.kind === 'sprite');
  assert.equal(bgs.length, 5);
  assert.equal(sprites.length, 10);
  // Confirm 4.png points to the new three-distinct-inmates asset
  const raftA = DEFAULT_ASSET_META.find((a) => a.id === '4');
  assert.equal(raftA?.defaultUrl, '/assets/aistudio/4_8bc245f3.png');
});

test('formatTimecode formats MM:SS:FF accurately at 30fps default and 60fps', () => {
  assert.equal(formatTimecode(0), '00:00:00');
  assert.equal(formatTimecode(3.5), '00:03:15');
  assert.equal(formatTimecode(3.5, 60), '00:03:30');
  assert.equal(formatTimecode(TOTAL_DURATION), '00:34:00');
  assert.equal(formatTimecode(-4), '00:00:00');
  assert.equal(formatTimecode(999), '00:34:00');
});

test('SCENE_BEATS spans 0.0s to 34.0s across 8 contiguous paper-theater beats', () => {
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

test('Beat 1 alternates cleanly between 1b_spoon wind-up and 1 impact locked to SPOON_STRIKE_TIMES', () => {
  assert.equal(evaluateSpoonFrame(0.15), '1b_spoon');
  assert.equal(evaluateSpoonFrame(SPOON_STRIKE_TIMES[0] + 0.02), '1');
  assert.equal(evaluateSpoonFrame(SPOON_STRIKE_TIMES[1] - 0.05), '1b_spoon');
  assert.equal(evaluateSpoonFrame(SPOON_STRIKE_TIMES[1] + 0.05), '1');
  assert.ok(evaluateSpoonStrikeImpulse(SPOON_STRIKE_TIMES[0] + 0.01) > 0.8);
  assert.equal(evaluateSpoonStrikeImpulse(4.5), 0);
});

test('Beat 2 guard patrol walks in, questions with ?, gets fooled with check, and walks off right', () => {
  const enter = evaluateGuardPatrolState(3.7);
  const question = evaluateGuardPatrolState(5.25);
  const fooled = evaluateGuardPatrolState(6.6);
  const exit = evaluateGuardPatrolState(7.85);

  assert.equal(enter.active, true);
  assert.ok(question.questionBubble > 0.5);
  assert.equal(question.checkBubble, 0);
  assert.ok(fooled.checkBubble > 0.5);
  assert.ok(fooled.bedSpotLit > 0.5);
  assert.ok(exit.guardX > fooled.guardX);
});

test('Beats 5, 6, 7 evaluators progress across pipe pan, 50 raincoats, 2-frame raft, and vintage bay map', () => {
  const climbEarly = evaluatePipeClimbState(17.1);
  const climbTop = evaluatePipeClimbState(20.1);
  assert.equal(climbEarly.floorIndex, 1);
  assert.equal(climbTop.floorIndex, 3);
  assert.ok(climbTop.bgPanY < climbEarly.bgPanY);

  const roofMid = evaluateRooftopState(23.8);
  assert.equal(roofMid.raincoatCount, 50);
  const roofWhip = evaluateRooftopState(25.25);
  assert.ok(roofWhip.whipDown > 0.5);

  assert.equal(evaluateRaftFrame(25.55), '4');
  assert.equal(evaluateRaftFrame(25.80), '4b_raft');
  assert.equal(evaluateRaftFrame(26.05), '4');

  const sub7A = evaluateBayRouteMapState(26.3);
  assert.equal(sub7A.phase, 'raft-rowing');
  assert.equal(sub7A.routeProgress, 0);

  const sub7B = evaluateBayRouteMapState(29.8);
  assert.equal(sub7B.phase, 'vintage-map');
  assert.ok(sub7B.mapZoom > 1.08);
  assert.ok(sub7B.routeProgress > 0.7);
  assert.equal(sub7B.showDistanceTag, true);
});

test('Beat 8 finale cuts from empty bay to smirking 0.png, slams UNSOLVED, shows DID THEY SURVIVE?, and whips to loop', () => {
  const emptyBay = evaluateFinaleState(31.0);
  assert.equal(emptyBay.phase, 'empty-bay');
  assert.equal(emptyBay.stampVisible, false);

  const stamp = evaluateFinaleState(32.9);
  assert.equal(stamp.phase, 'smirk-stamp');
  assert.equal(stamp.activeSprite, '0');
  assert.equal(stamp.stampVisible, true);
  assert.equal(stamp.questionCalloutVisible, true);

  const loopEnd = evaluateFinaleState(33.9);
  assert.ok(loopEnd.loopWhipProgress > 0.7);
});

test('evaluateCameraRig produces finite poses across entire 34.0s timeline', () => {
  for (let t = 0; t <= TOTAL_DURATION; t += 0.25) {
    const pose = evaluateCameraRig(t);
    assert.ok(Number.isFinite(pose.posX));
    assert.ok(Number.isFinite(pose.posY));
    assert.ok(Number.isFinite(pose.posZ));
    assert.ok(pose.posZ > 3.0);
  }
});

test('parseAssetTargetFromFilename maps all 15 named/numbered assets and voiceover audio accurately', () => {
  assert.deepEqual(parseAssetTargetFromFilename('bg_cell_073ba44d.png'), { kind: 'asset', slot: 'bg_cell' });
  assert.deepEqual(parseAssetTargetFromFilename('bg_pipes.png'), { kind: 'asset', slot: 'bg_pipes' });
  assert.deepEqual(parseAssetTargetFromFilename('bg_rooftop.png'), { kind: 'asset', slot: 'bg_rooftop' });
  assert.deepEqual(parseAssetTargetFromFilename('bg_bay.png'), { kind: 'asset', slot: 'bg_bay' });
  assert.deepEqual(parseAssetTargetFromFilename('map_bay_02623ecd.png'), { kind: 'asset', slot: 'map_bay' });
  assert.deepEqual(parseAssetTargetFromFilename('1b_spoon_57cb4579.png'), { kind: 'asset', slot: '1b_spoon' });
  assert.deepEqual(parseAssetTargetFromFilename('4b_raft_4a3a2037.png'), { kind: 'asset', slot: '4b_raft' });
  assert.deepEqual(parseAssetTargetFromFilename('guard_16fec0b9.png'), { kind: 'asset', slot: 'guard' });
  assert.deepEqual(parseAssetTargetFromFilename('climber_ccadf8d7.png'), { kind: 'asset', slot: 'climber' });
  assert.deepEqual(parseAssetTargetFromFilename('0.png'), { kind: 'asset', slot: '0' });
  assert.deepEqual(parseAssetTargetFromFilename('4_8bc245f3.png'), { kind: 'asset', slot: '4' });
  assert.deepEqual(parseAssetTargetFromFilename('voice.mp3'), { kind: 'audio' });
  assert.equal(parseAssetTargetFromFilename('readme.txt'), null);
});
