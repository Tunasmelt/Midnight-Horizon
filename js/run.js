// Sunset Run: five stages, a clock that every tunnel fills up, and an end. Pure numbers.
export const STAGES = 5,
  FIRST = 130,
  EXTRA = 100,
  POINTS = 1000,
  PER_SECOND = 20;
/** Puts a run at its start. `run` may be any object: these are the only fields that count. */
export const newRun = (run = {}) => Object.assign(run, { stage: 1, clock: FIRST, score: 0, over: false, made: false, left: 0 });
/**
 * One step. crossed: a tunnel was driven through in it. Says what happened: 'stage', 'made', 'late' or null.
 * Who leaves the last tunnel as the clock runs out has made it.
 */
export function stepRun(run, dt, crossed = false) {
  if (run.over) return null;
  run.clock -= dt;
  if (crossed) {
    if (run.stage >= STAGES) {
      run.left = Math.max(0, run.clock);
      run.clock = run.left;
      run.score += POINTS + Math.ceil(run.left) * PER_SECOND;
      run.over = run.made = true;
      return 'made';
    }
    run.stage++;
    run.clock = Math.max(0, run.clock) + EXTRA;
    run.score += POINTS;
    return 'stage';
  }
  if (run.clock > 0) return null;
  run.clock = 0;
  run.over = true;
  return 'late';
}
