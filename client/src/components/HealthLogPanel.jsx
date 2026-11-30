import { useState } from 'react';
import { api } from '../api/client.js';

const field = { width: '100%', marginTop: 5 };
const section = { borderTop: '1px solid var(--border)', paddingTop: 14, marginTop: 14 };

export default function HealthLogPanel({ date, summary, onRefresh }) {
  const [waterMl, setWaterMl] = useState('250');
  const [mealType, setMealType] = useState('breakfast');
  const [food, setFood] = useState('');
  const [steps, setSteps] = useState(summary?.stepCount ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(action) {
    setBusy(true); setError('');
    try { await action(); await onRefresh?.(); }
    catch (err) { setError(err.message || 'Could not save health log.'); }
    finally { setBusy(false); }
  }

  return (
    <section style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 16, marginTop: 18 }}>
      <h2 style={{ fontSize: 17, margin: 0 }}>Health & daily logs</h2>
      <p style={{ color: 'var(--text-dim)', fontSize: 12.5, margin: '5px 0 12px' }}>Quick logs are tracked separately from your executable missions.</p>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
        <strong>Water today</strong><span>{summary?.totalWaterMl ?? 0} ml</span>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input aria-label="Water amount in milliliters" type="number" min="1" max="5000" value={waterMl} onChange={e => setWaterMl(e.target.value)} style={{ ...field, marginTop: 0, flex: 1 }} />
        <button className="btn btn-primary" type="button" disabled={busy || !Number.isInteger(Number(waterMl)) || Number(waterMl) <= 0 || Number(waterMl) > 5000}
          onClick={() => run(() => api.logWater({ date, amountMl: Number(waterMl) }))}>+ Water</button>
      </div>
      <div style={section}>
        <strong style={{ fontSize: 13 }}>Food / meal</strong>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <select aria-label="Meal type" value={mealType} onChange={e => setMealType(e.target.value)} style={{ flex: '0 0 115px' }}>
            {['breakfast','lunch','dinner','snack','other'].map(x => <option key={x} value={x}>{x}</option>)}
          </select>
          <input aria-label="Food description" placeholder="What did you eat?" value={food} onChange={e => setFood(e.target.value)} style={{ ...field, marginTop: 0, flex: 1 }} />
        </div>
        <button type="button" className="btn-ghost" disabled={busy || !food.trim()} style={{ marginTop: 8 }} onClick={() => run(async () => { await api.logFood({ date, mealType, description: food.trim() }); setFood(''); })}>Add meal</button>
        {(summary?.foodEntries || []).map(entry => <div key={entry._id} style={{ fontSize: 12.5, color: 'var(--text-dim)', marginTop: 5 }}>{entry.mealType}: {entry.description}</div>)}
      </div>
      <div style={section}>
        <strong style={{ fontSize: 13 }}>Steps today</strong>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <input aria-label="Daily step count" type="number" min="0" max="200000" step="1" value={steps} onChange={e => setSteps(e.target.value)} placeholder="Enter step count" style={{ ...field, marginTop: 0, flex: 1 }} />
          <button type="button" className="btn-ghost" disabled={busy || steps === '' || !Number.isInteger(Number(steps)) || Number(steps) < 0 || Number(steps) > 200000}
            onClick={() => run(() => api.setSteps(date, Number(steps)))}>Save steps</button>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 5 }}>Saved: {summary?.stepCount == null ? 'Not logged' : summary.stepCount.toLocaleString()}</div>
      </div>
      {(summary?.healthInsights || []).map((insight, i) => <p key={i} style={{ color: 'var(--text-dim)', fontSize: 12.5, marginBottom: 0 }}>{insight.message}</p>)}
      {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: 12.5 }}>{error}</p>}
    </section>
  );
}
