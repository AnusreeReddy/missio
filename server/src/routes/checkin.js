import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import * as checkInRepo from '../repositories/checkInRepo.js';

const router = Router();
router.use(requireAuth);
function today() { return new Date().toISOString().slice(0, 10); }
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
router.post('/', (req, res) => {
  const body = req.body;
  const allowed = new Set(['date', 'sleepHours', 'energyLevel']);
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some((k) => !allowed.has(k))) {
    return res.status(400).json({ error: 'Only date, sleepHours, and energyLevel are accepted' });
  }
  const date = body.date || today();
  if (!validDate(date)) return res.status(400).json({ error: 'date must be a real YYYY-MM-DD date' });
  const { sleepHours, energyLevel } = body;
  if (sleepHours !== undefined && sleepHours !== null && (typeof sleepHours !== 'number' || !Number.isFinite(sleepHours) || sleepHours < 0 || sleepHours > 24)) {
    return res.status(400).json({ error: 'sleepHours must be between 0 and 24' });
  }
  if (energyLevel !== undefined && energyLevel !== null && (!Number.isInteger(energyLevel) || energyLevel < 1 || energyLevel > 5)) {
    return res.status(400).json({ error: 'energyLevel must be an integer from 1 to 5' });
  }
  return res.json(checkInRepo.upsertCheckIn(req.userId, date, { sleepHours, energyLevel }));
});
router.get('/:date', (req, res) => {
  if (!validDate(req.params.date)) return res.status(400).json({ error: 'date must be a real YYYY-MM-DD date' });
  return res.json(checkInRepo.getCheckIn(req.userId, req.params.date) || null);
});
export default router;
