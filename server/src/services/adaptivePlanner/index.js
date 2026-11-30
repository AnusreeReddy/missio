import * as missionRepo from '../../repositories/missionRepo.js';
import * as planRepo from '../../repositories/planRepo.js';
import * as checkInRepo from '../../repositories/checkInRepo.js';
import * as userRepo from '../../repositories/userRepo.js';
import { generateMissionVariants } from '../missionGenerator/index.js';

const SLEEP_LOW_THRESHOLD = 5.5;
function decideDefaultVariant({ yesterdayMission, checkIn }) {
  const adjustments = [];
  let variant = 'ideal';
  if (yesterdayMission && yesterdayMission.status === 'skipped') {
    variant = 'minimum';
    adjustments.push('yesterday-skipped -> default to minimum today');
  }
  if (checkIn?.sleepHours != null && checkIn.sleepHours < SLEEP_LOW_THRESHOLD) {
    variant = variant === 'ideal' ? 'minimum' : variant;
    adjustments.push(`low sleep (${checkIn.sleepHours}h) -> default to minimum`);
  }
  return { variant, adjustments };
}
export async function generatePreflight(userId, date) {
  const existing = planRepo.getPlanForDate(userId, date);
  if (existing) return hydrate(existing);
  const user = userRepo.findUserById(userId);
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });
  const goals = user.goals?.length ? user.goals : [{ category: 'dsa', level: 'easy', dailyTimeBudgetMin: 25 }];
  const checkIn = checkInRepo.getLatestCheckIn(userId);
  const missionIds = [];
  const adjustmentsAll = [];
  for (const goal of goals) {
    const domain = goal.category;
    const timeBudgetMin = goal.dailyTimeBudgetMin || 20;
    const yesterdayMission = missionRepo.listRecentByDomain(userId, domain, 2)[1] || null;
    const { variant: defaultVariant, adjustments } = decideDefaultVariant({ yesterdayMission, checkIn });
    adjustmentsAll.push(...adjustments);
    const { topic, difficulty, variants } = await generateMissionVariants(userId, domain, timeBudgetMin);
    const active = variants[defaultVariant];
    const mission = missionRepo.createMission({
      userId, date, domain, topic, difficulty, variant: defaultVariant, title: active.title,
      status: 'planned', estMinutes: active.estMinutes, generatedBy: active.generatedBy,
      steps: active.steps, variantsAvailable: variants,
    });
    missionIds.push(mission._id);
  }
  const plan = planRepo.createPlan({ userId, date, missionIds, basis: { checkInId: checkIn?._id || null, adjustmentsApplied: adjustmentsAll } });
  return hydrate(plan);
}
function hydrate(plan) {
  const missions = plan.missionIds.map((id) => missionRepo.getMission(id)).filter(Boolean);
  return { ...plan, missions, healthInsights: [] };
}
export function getPlanForDate(userId, date) {
  const plan = planRepo.getPlanForDate(userId, date);
  return plan ? hydrate(plan) : null;
}
export function swapVariant(missionId, variant) {
  const mission = missionRepo.getMission(missionId);
  if (!mission) throw Object.assign(new Error('Mission not found'), { status: 404 });
  if (!mission.variantsAvailable || !mission.variantsAvailable[variant]) throw Object.assign(new Error(`Variant "${variant}" not available for this mission`), { status: 400 });
  const chosen = mission.variantsAvailable[variant];
  return missionRepo.updateMission(missionId, { variant, title: chosen.title, steps: chosen.steps, estMinutes: chosen.estMinutes, status: 'planned' });
}
