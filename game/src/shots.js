// Screenshot staging: ?shot=cover|explore|gate|win poses a real run at
// its most readable moment — golden trail behind you, chart half-inked,
// exit starred, counters mid-run — using only the game's own state and
// renderer. Nothing here draws; it just plays the opening moves fast.

export function stageShot(game, name) {
  if (name === 'cover') {
    // Depth III mid-run: gate just opened, trail winding behind, a
    // sentinel's vision cone sweeping in, portal glowing nearby.
    game.startRun(2, 'cartographer', 'ember-chart');
    game.claimKeys(1);
    game.markGemsTaken(7);
    game.revealAlongSolution(0.85, 2);
    game.placePlayerNearCenter(0.4, 0.75);
    game.seedTrailAlongSolution(0.62);
    game.moveSentinelNearPlayer(0, 3);
    game.setRunStats({ elapsed: 167, steps: 184, oil: 118, hearts: 3 });
    game.state.flares = 2;
    game.popup(game.state.player.x, game.state.player.y, '+100', '#57e6c9');
    game.toast('🗝 Sun Key claimed — the Ember Gate grinds open!', '#ffd34d', 999);
  } else if (name === 'explore') {
    // Depth II: a flare just burned — chart blooming wide, key ahead.
    game.startRun(1, 'cartographer', 'drowned-gallery');
    game.markGemsTaken(3);
    game.revealAlongSolution(0.46, 2);
    game.placePlayerOnSolution(0.34);
    game.seedTrailAlongSolution(0.34);
    game.revealAround(game.state.player.x, game.state.player.y, 5.5);
    game.stageFlareFx();
    game.revealAroundKey(0);
    game.moveSentinelNearPlayer(0, 6);
    game.setRunStats({ elapsed: 74, steps: 96, oil: 121, hearts: 4 });
    game.toast('✦ Flare! The chart blooms — and the Sun Key glints ahead…', '#fff3c4', 999);
  } else if (name === 'gate') {
    // Depth IV under pressure: low oil, sentinels closing in.
    game.startRun(3, 'nightmare', 'violet-deep');
    game.claimKeys(1);
    game.markGemsTaken(8);
    game.revealAlongSolution(0.68, 2);
    game.placePlayerOnSolution(0.58);
    game.seedTrailAlongSolution(0.58);
    game.moveSentinelNearPlayer(0, 2);
    game.moveSentinelNearPlayer(1, 5);
    game.setRunStats({ elapsed: 213, steps: 261, oil: 34, hearts: 2 });
    game.state.flares = 1;
    game.toast('⚠ A sentinel has your scent — run for the gate!', '#ff8a9a', 999);
  } else if (name === 'win') {
    // Depth V escaped: full chart, three stars, the counted run.
    game.startRun(4, 'cartographer', 'sunken-crown');
    game.claimKeys(3);
    game.markGemsTaken(11);
    game.revealEverything();
    game.seedTrailAlongSolution(1);
    game.placePlayerAtExit();
    game.setRunStats({ elapsed: 186, steps: 298, oil: 92, hearts: 3 });
    game.state.flares = 2;
    game.finishWin();
  } else {
    return false;
  }
  game.state.frozen = true;
  game.state.clock = 12.34;
  game.refreshDerived();
  return true;
}
