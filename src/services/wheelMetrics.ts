export interface ScoredValue { score: number }
export function calculateWheelMetrics(values: ScoredValue[]) {
  if (!values.length) return { average: 0, balance: 0, highest: 0, lowest: 0, spread: 0 };
  const scores = values.map(v => Number(v.score));
  if (scores.some(score => !Number.isFinite(score) || score < 1 || score > 10)) throw new RangeError('Оцінка має бути в діапазоні від 1 до 10.');
  const average = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((sum, score) => sum + (score - average) ** 2, 0) / scores.length;
  const deviation = Math.sqrt(variance);
  const highest = Math.max(...scores), lowest = Math.min(...scores);
  return { average: Number(average.toFixed(2)), balance: Math.round(Math.max(0, Math.min(100, 100 * (1 - deviation / 4.5)))), highest, lowest, spread: highest - lowest };
}
