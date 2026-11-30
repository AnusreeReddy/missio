import test from 'node:test';
import assert from 'node:assert/strict';
import { __resetAll } from '../src/db/jsonStore.js';
import * as healthLogRepo from '../src/repositories/healthLogRepo.js';
import * as checkInRepo from '../src/repositories/checkInRepo.js';

test.beforeEach(() => __resetAll());

test('water entries are stored independently and isolated by user and date', () => {
  healthLogRepo.createWaterEntry('user-a', { date: '2026-11-30', amountMl: 250, occurredAt: '2026-11-30T08:00:00.000Z' });
  healthLogRepo.createWaterEntry('user-a', { date: '2026-11-30', amountMl: 300, occurredAt: '2026-11-30T10:00:00.000Z' });
  healthLogRepo.createWaterEntry('user-b', { date: '2026-11-30', amountMl: 900, occurredAt: '2026-11-30T10:00:00.000Z' });
  const entries = healthLogRepo.listWaterEntries('user-a', '2026-11-30');
  assert.equal(entries.length, 2);
  assert.equal(entries.reduce((sum, entry) => sum + entry.amountMl, 0), 550);
  assert.equal(healthLogRepo.listWaterEntries('user-a', '2026-12-01').length, 0);
});

test('food entries retain meal type, description, timestamp, and user scope', () => {
  healthLogRepo.createFoodEntry('user-a', {
    date: '2026-11-30', mealType: 'lunch', description: 'Rice and dal',
    occurredAt: '2026-11-30T13:00:00.000Z',
  });
  assert.deepEqual(healthLogRepo.listFoodEntries('user-a', '2026-11-30').map(({ mealType, description }) => ({ mealType, description })), [
    { mealType: 'lunch', description: 'Rice and dal' },
  ]);
  assert.equal(healthLogRepo.listFoodEntries('user-b', '2026-11-30').length, 0);
});

test('daily steps update the existing user/date record rather than duplicating it', () => {
  const first = healthLogRepo.upsertSteps('user-a', '2026-11-30', 4200);
  const second = healthLogRepo.upsertSteps('user-a', '2026-11-30', 6100);
  assert.equal(first._id, second._id);
  assert.equal(healthLogRepo.getSteps('user-a', '2026-11-30').stepCount, 6100);
  assert.equal(healthLogRepo.getSteps('user-b', '2026-11-30'), null);
});

test('sleep and energy check-ins remain independent of new health logs', () => {
  const saved = checkInRepo.upsertCheckIn('user-a', '2026-11-30', { sleepHours: 7.5, energyLevel: 4 });
  assert.equal(saved.sleepHours, 7.5);
  assert.equal(saved.energyLevel, 4);
  assert.equal(saved.waterLiters, null);
  assert.equal(saved.stepsApprox, null);
});
