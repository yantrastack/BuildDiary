/** Open-Meteo (no key). Site: Warangal. Used on Home, in the evening summary, and by the AI helper when planning tomorrow. */
const URL = "https://api.open-meteo.com/v1/forecast?latitude=17.97&longitude=79.6&timezone=Asia%2FKolkata&forecast_days=3"
  + "&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,weather_code";

const CODES: [number, string][] = [[0, "Clear"], [3, "Cloudy"], [48, "Fog"], [57, "Drizzle"], [67, "Rain"], [77, "Snow"], [82, "Showers"], [99, "Thunderstorm"]];
const label = (c: number) => CODES.find(([max]) => c <= max)?.[1] ?? "—";

export type Weather = { now: { temp: number; label: string }; days: { date: string; max: number; min: number; rainChance: number; rainMm: number; label: string }[] };

export async function getWeather(): Promise<Weather | null> {
  try {
    const res = await fetch(URL, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const j = await res.json();
    return {
      now: { temp: Math.round(j.current.temperature_2m), label: label(j.current.weather_code) },
      days: j.daily.time.map((date: string, i: number) => ({
        date, max: Math.round(j.daily.temperature_2m_max[i]), min: Math.round(j.daily.temperature_2m_min[i]),
        rainChance: j.daily.precipitation_probability_max[i] ?? 0, rainMm: j.daily.precipitation_sum[i] ?? 0, label: label(j.daily.weather_code[i]),
      })),
    };
  } catch { return null; }
}
