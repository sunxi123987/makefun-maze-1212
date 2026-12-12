// Screenshot staging: ?shot=cover|explore|gate|win poses a real run at
// its most readable moment — chart half-inked, exit starred, counters
// mid-run — using only the game's own state and renderer. Nothing here
// draws; it just plays the opening moves very, very fast.

export function stageShot(game, name) {
  if (name === 'cover') {
    // Depth III mid-run: one gate opened, chart past half, door in sight.
    game.startRun(2, 'cartographer', 'ember-chart');
    game.claimKeys(1);
    game.markGemsTaken(7);
    game.revealAlongSolution(0.85, 2);
    game.placePlayerNearCenter(0.4, 0.75);
    game.moveSentinelNearPlayer(0, 4);
    game.setRunStats({ elapsed: 167, steps: 184, oil: 118, hearts: 3 });
    game.toast('🗝 Sun Key claimed — the Ember Gate grinds open!', '#ffd34d', 999);
  } else if (name === 'explore') {
    // Depth II early: fog still thick, the first key glinting ahead.
    game.startRun(1, 'cartographer', 'drowned-gallery');
    game.markGemsTaken(3);
    game.revealAlongSolution(0.46, 2);
    game.placePlayerOnSolution(0.34);
    game.revealAroundKey(0);
    game.moveSentinelNearPlayer(0, 6);
    game.setRunStats({ elapsed: 74, steps: 96, oil: 121, hearts: 4 });
    game.toast('✦ The chart inks itself in as you explore…', '#9fe8d8', 999);
  } else if (name === 'gate') {
    // Depth IV under pressure: low oil, a sentinel on your scent.
    game.startRun(3, 'nightmare', 'violet-deep');
    game.claimKeys(1);
    game.markGemsTaken(8);
    game.revealAlongSolution(0.68, 2);
    game.placePlayerOnSolution(0.58);
    game.moveSentinelNearPlayer(0, 2);
    game.moveSentinelNearPlayer(1, 5);
    game.setRunStats({ elapsed: 213, steps: 261, oil: 34, hearts: 2 });
    game.toast('⚠ A sentinel has your scent — run for the gate!', '#ff8a9a', 999);
  } else if (name === 'win') {
    // Depth V escaped: full chart, three stars, the counted run.
    game.startRun(4, 'cartographer', 'sunken-crown');
    game.claimKeys(3);
    game.markGemsTaken(11);
    game.revealEverything();
    game.placePlayerAtExit();
    game.setRunStats({ elapsed: 186, steps: 298, oil: 92, hearts: 3 });
    game.finishWin();
  } else {
    return false;
  }
  game.state.frozen = true;
  game.state.clock = 12.34;
  game.refreshDerived();
  return true;
}
