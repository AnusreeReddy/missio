/**
 * Mission-domain registry.
 *
 * A domain describes how curated content is packaged into an executable
 * mission. The mission lifecycle itself remains domain-agnostic.
 *
 * Add a domain here only after its content schema and execution adapter exist.
 * Non-mission tracking (water, meals, steps) belongs in dedicated log flows,
 * not in this registry.
 */
export const DOMAIN_REGISTRY = Object.freeze({
  dsa: Object.freeze({
    id: 'dsa',
    label: 'Interview / DSA prep',
    missionLabel: 'DSA',
    progressLabel: 'DSA',
    type: 'study',
    enabled: true,
    curriculumOrder: [
      'arrays',
      'two-pointers',
      'binary-search',
      'sliding-window',
      'hashing',
      'linked-list',
      'stacks',
      'trees',
      'graphs',
      'dynamic-programming',
      'backtracking',
    ],
    buildInstruction(item) {
      return `Solve "${item.payload.title}" (${item.difficulty}). Aim for a working solution, then review the approach.`;
    },
    estimateStepDurationSec(item) {
      return item.estMinutes * 60;
    },
    itemLabel(item) {
      return item.payload?.title || null;
    },
    itemUrl(item) {
      return item.payload?.url || null;
    },
  }),
  fitness: Object.freeze({
    id: 'fitness',
    label: 'Fitness / exercise',
    missionLabel: 'Workout',
    progressLabel: 'Fitness',
    type: 'exercise',
    enabled: true,
    curriculumOrder: [],
    buildInstruction(item) {
      const p = item.payload;
      return `${p.name}: ${p.sets} sets x ${p.reps} reps, rest ${p.restSec}s between sets.`;
    },
    estimateStepDurationSec(item) {
      const p = item.payload;
      const workSec = (p.sets || 1) * ((p.reps || 1) * 3);
      const restSec = (p.sets || 1) * (p.restSec || 0);
      return workSec + restSec;
    },
    itemLabel(item) {
      return item.payload?.name || null;
    },
    itemUrl(item) {
      return item.payload?.url || item.payload?.demoRef || null;
    },
  }),
});

export function getDomainConfig(domain) {
  return DOMAIN_REGISTRY[domain] || null;
}

export function isSupportedMissionDomain(domain) {
  return Boolean(DOMAIN_REGISTRY[domain]?.enabled);
}

export function getMissionDomainIds() {
  return Object.values(DOMAIN_REGISTRY)
    .filter((domain) => domain.enabled)
    .map((domain) => domain.id);
}
