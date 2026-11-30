import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import * as healthLogRepo from '../repositories/healthLogRepo.js';
import * as checkInRepo from '../repositories/checkInRepo.js';

const router = Router();
router.use(requireAuth);
const MEAL_TYPES = new Set(['breakfast', 'lunch', 'dinner', 'snack', 'other']);
const allowed = {
  water: new Set(['date', 'amountMl', 'timestamp']),
  food: new Set(['date', 'mealType', 'description', 'timestamp']),
  steps: new Set(['stepCount']),
};
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
function validTimestamp(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));
}
function only(body, keys) {
  return body && typeof body === 'object' && !Array.isArray(body) && Object.keys(body).every((k) => keys.has(k));
}
const bad = (res, message) => res.status(400).json({ error: message });

router.post('/water', (req, res) => {
  if (!only(req.body, allowed.water)) return bad(res, 'Unexpected or invalid request fields');
  const { date, amountMl, timestamp } = req.body;
  if (!validDate(date)) return bad(res, 'date must be a real YYYY-MM-DD date');
  if (!Number.isInteger(amountMl) || amountMl < 1 || amountMl > 5000) return bad(res, 'amountMl must be an integer between 1 and 5000');
  if (timestamp !== undefined && !validTimestamp(timestamp)) return bad(res, 'timestamp must be a valid ISO timestamp');
  return res.status(201).json(healthLogRepo.createWaterEntry(req.userId, { date, amountMl, occurredAt: timestamp || new Date().toISOString() }));
});

router.post('/food', (req, res) => {
  if (!only(req.body, allowed.food)) return bad(res, 'Unexpected or invalid request fields');
  const { date, mealType, description, timestamp } = req.body;
  if (!validDate(date)) return bad(res, 'date must be a real YYYY-MM-DD date');
  if (!MEAL_TYPES.has(mealType)) return bad(res, 'mealType must be breakfast, lunch, dinner, snack, or other');
  if (typeof description !== 'string' || !description.trim() || description.trim().length > 240) return bad(res, 'description must contain 1 to 240 characters');
  if (timestamp !== undefined && !validTimestamp(timestamp)) return bad(res, 'timestamp must be a valid ISO timestamp');
  return res.status(201).json(healthLogRepo.createFoodEntry(req.userId, { date, mealType, description: description.trim(), occurredAt: timestamp || new Date().toISOString() }));
});

router.put('/steps/:date', (req, res) => {
  if (!only(req.body, allowed.steps)) return bad(res, 'Unexpected or invalid request fields');
  const { date } = req.params;
  const { stepCount } = req.body;
  if (!validDate(date)) return bad(res, 'date must be a real YYYY-MM-DD date');
  if (!Number.isInteger(stepCount) || stepCount < 0 || stepCount > 200000) return bad(res, 'stepCount must be an integer between 0 and 200000');
  return res.json(healthLogRepo.upsertSteps(req.userId, date, stepCount));
});

router.get('/summary/:date', (req, res) => {
  const { date } = req.params;
  if (!validDate(date)) return bad(res, 'date must be a real YYYY-MM-DD date');
  const waterEntries = healthLogRepo.listWaterEntries(req.userId, date);
  const foodEntries = healthLogRepo.listFoodEntries(req.userId, date);
  const steps = healthLogRepo.getSteps(req.userId, date);
  const checkIn = checkInRepo.getCheckIn(req.userId, date);
  const totalWaterMl = waterEntries.reduce((sum, entry) => sum + entry.amountMl, 0);
  const healthInsights = totalWaterMl > 0 && totalWaterMl < 1000
    ? [{ type: 'water-intake', message: 'Your logged water intake is below 1 L so far today.' }]
    : [];
  return res.json({ date, waterEntries, totalWaterMl, foodEntries, stepCount: steps?.stepCount ?? null,
    checkIn: checkIn ? { sleepHours: checkIn.sleepHours ?? null, energyLevel: checkIn.energyLevel ?? null } : null, healthInsights });
});
export default router;
