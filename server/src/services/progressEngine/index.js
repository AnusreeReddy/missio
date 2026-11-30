import * as progressRepo from '../../repositories/progressRepo.js';
import { topicsForDomain } from '../contentLibrary/index.js';
import { getDomainConfig } from '../../config/domainRegistry.js';

export function difficultyForTopic(userId, domain, topicId) {
  const state = progressRepo.getTopicState(userId, domain, topicId);
  return state?.lastDifficulty || 'easy';
}

// Pick the single best focus topic for today in a given mission domain.
export function pickFocusTopic(userId, domain) {
  const config = getDomainConfig(domain);
  if (!config) return null;

  const available = topicsForDomain(domain);
  const curriculumOrder = config.curriculumOrder || [];
  const orderedCurriculum = curriculumOrder.filter((topic) => available.includes(topic));
  const order = [...orderedCurriculum, ...available.filter((topic) => !orderedCurriculum.includes(topic))];
  const stateByTopic = new Map(
    progressRepo.listForUserDomain(userId, domain).map((p) => [p.topicId, p])
  );

  const neverAttempted = order.find((topic) => !stateByTopic.has(topic));
  if (neverAttempted) return neverAttempted;

  let best = order[0] || null;
  let bestTime = Infinity;
  for (const topic of order) {
    const state = stateByTopic.get(topic);
    const completedAt = state?.lastCompletedAt ? new Date(state.lastCompletedAt).getTime() : 0;
    if (completedAt < bestTime) {
      bestTime = completedAt;
      best = topic;
    }
  }
  return best;
}

export function recordOutcome(userId, domain, topicId, outcome) {
  return progressRepo.recordOutcome(userId, domain, topicId, outcome);
}
