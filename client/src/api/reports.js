import { api } from './client';

export async function fetchWeeklyReport() {
  const { data } = await api.get('/reports/weekly');
  return data.report;
}
