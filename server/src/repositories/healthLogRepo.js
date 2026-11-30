import { collection } from '../db/jsonStore.js';

const WaterEntries = collection('waterEntries');
const FoodEntries = collection('foodEntries');
const DailySteps = collection('dailySteps');

export function createWaterEntry(userId, { date, amountMl, occurredAt }) {
  return WaterEntries.insert({ userId, date, amountMl, occurredAt });
}
export function listWaterEntries(userId, date) {
  return WaterEntries.find({ userId, date }).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
}
export function createFoodEntry(userId, { date, mealType, description, occurredAt }) {
  return FoodEntries.insert({ userId, date, mealType, description, occurredAt });
}
export function listFoodEntries(userId, date) {
  return FoodEntries.find({ userId, date }).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
}
export function upsertSteps(userId, date, stepCount) {
  const existing = DailySteps.findOne({ userId, date });
  return existing ? DailySteps.updateById(existing._id, { stepCount }) : DailySteps.insert({ userId, date, stepCount });
}
export function getSteps(userId, date) {
  return DailySteps.findOne({ userId, date });
}
