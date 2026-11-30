import * as contentLibrary from '../contentLibrary/index.js';
import * as progressEngine from '../progressEngine/index.js';
import { packageMissionWithAI } from '../../ai/client.js';
import { getDomainConfig } from '../../config/domainRegistry.js';

// ---- Stage 1: deterministic selection (no AI) -----------------------------

function greedyFill(candidates, timeBudgetMin) {
  const sorted = [...candidates].sort((a, b) => a.estMinutes - b.estMinutes);
  const selected = [];
  let total = 0;
  for (const item of sorted) {
    if (total + item.estMinutes > timeBudgetMin && selected.length > 0) continue;
    selected.push(item);
    total += item.estMinutes;
    if (total >= timeBudgetMin) break;
  }
  if (selected.length === 0 && sorted.length > 0) selected.push(sorted[0]);
  return { selected, total };
}

export function selectCandidates(userId, domain, timeBudgetMin) {
  if (!getDomainConfig(domain)) {
    throw new Error(`Unsupported mission domain: ${domain}`);
  }

  const topic = progressEngine.pickFocusTopic(userId, domain);
  if (!topic) {
    throw new Error(`No curated content topics available for mission domain: ${domain}`);
  }
  const difficulty = progressEngine.difficultyForTopic(userId, domain, topic);
  const pool = contentLibrary.candidatesForTopic(domain, topic, difficulty);

  const idealBudget = Math.max(timeBudgetMin, 10);
  let { selected: idealItems, total: idealMinutes } = greedyFill(pool, idealBudget);

  if (idealMinutes < idealBudget * 0.8) {
    const band = contentLibrary.bandFor(difficulty);
    const chosen = new Set(idealItems.map((i) => i._id));
    const extras = contentLibrary
      .allForDomain(domain)
      .filter((i) => !chosen.has(i._id) && i.topic !== topic && band.includes(i.difficulty))
      .sort((a, b) => a.estMinutes - b.estMinutes);
    for (const item of extras) {
      if (idealMinutes + item.estMinutes > idealBudget) continue;
      idealItems.push(item);
      idealMinutes += item.estMinutes;
      if (idealMinutes >= idealBudget * 0.8) break;
    }
  }

  const minCount = Math.max(1, Math.round(idealItems.length * 0.4));
  const minimumItems = idealItems.slice(0, minCount);
  const rescueItems = idealItems.slice(0, 1);

  return {
    topic,
    difficulty,
    ideal: { items: idealItems, estMinutes: idealMinutes },
    minimum: { items: minimumItems, estMinutes: minimumItems.reduce((s, i) => s + i.estMinutes, 0) },
    rescue: { items: rescueItems, estMinutes: rescueItems.reduce((s, i) => s + i.estMinutes, 0) },
  };
}

// ---- Stage 2: packaging (AI-assisted, deterministic fallback) -------------

function deterministicPackaging(domain, topic, items) {
  const config = getDomainConfig(domain);
  const title = `${config.missionLabel}: ${titleCase(topic)}`;
  const steps = items.map((item, idx) => ({
    itemIndex: idx,
    instruction: config.buildInstruction(item),
  }));
  return { title, steps };
}

function titleCase(s) {
  return s.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
}

export async function packageVariant(domain, topic, difficulty, items) {
  const config = getDomainConfig(domain);
  if (!config) throw new Error(`Unsupported mission domain: ${domain}`);
  if (items.length === 0) {
    return { title: `${config.missionLabel} mission`, steps: [] };
  }

  const aiResult = await packageMissionWithAI({ domain, topic, difficulty, items });
  const packaging = aiResult || deterministicPackaging(domain, topic, items);

  return {
    title: packaging.title,
    generatedBy: { rule: 'stage1-greedy-fill', aiAssisted: Boolean(aiResult) },
    steps: packaging.steps.map((s) => {
      const item = items[s.itemIndex];
      return {
        contentItemId: item._id,
        order: s.itemIndex,
        durationSec: config.estimateStepDurationSec(item),
        instruction: s.instruction,
        label: config.itemLabel(item),
        url: config.itemUrl(item),
        completedAt: null,
      };
    }),
  };
}

// ---- Full mission-candidate generation (all 3 variants, packaged) ---------

export async function generateMissionVariants(userId, domain, timeBudgetMin) {
  const { topic, difficulty, ideal, minimum, rescue } = selectCandidates(userId, domain, timeBudgetMin);

  const [idealPkg, minimumPkg, rescuePkg] = await Promise.all([
    packageVariant(domain, topic, difficulty, ideal.items),
    packageVariant(domain, topic, difficulty, minimum.items),
    packageVariant(domain, topic, difficulty, rescue.items),
  ]);

  return {
    topic,
    difficulty,
    variants: {
      ideal: { ...idealPkg, estMinutes: ideal.estMinutes },
      minimum: { ...minimumPkg, estMinutes: minimum.estMinutes },
      rescue: { ...rescuePkg, estMinutes: rescue.estMinutes },
    },
  };
}
