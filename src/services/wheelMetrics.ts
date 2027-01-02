export interface ScoredValue { score: number }

export function calculateWheelMetrics(values: ScoredValue[]) {
  if (!values.length) return { average: 0, balance: 0, highest: 0, lowest: 0, spread: 0 };
  const scores = values.map(v => Number(v.score));
  if (scores.some(score => !Number.isFinite(score) || score < 0 || score > 100)) throw new RangeError('Оцінка має бути в діапазоні від 0 до 100%.');
  const average = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((sum, score) => sum + (score - average) ** 2, 0) / scores.length;
  const deviation = Math.sqrt(variance);
  const highest = Math.max(...scores), lowest = Math.min(...scores);
  return { average: Number(average.toFixed(2)), balance: Math.round(Math.max(0, Math.min(100, 100 * (1 - deviation / 50)))), highest, lowest, spread: highest - lowest };
}

/** Converts assessments stored with the former 1–10 scale to the 0–100% scale. */
export function migrateLegacyWheelAssessment<T extends { schemaVersion?: number; values: Array<{ score: number }> }>(assessment: T): T {
  if ((assessment.schemaVersion ?? 1) >= 2) return assessment;
  const values = assessment.values.map(value => ({
    ...value,
    score: Number((((value.score - 1) / 9) * 100).toFixed(2)),
  }));
  return { ...assessment, values, ...calculateWheelMetrics(values), schemaVersion: 2 } as T;
}
