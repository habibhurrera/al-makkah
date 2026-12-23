export type Light = 'day' | 'dusk' | 'night';

/** Pakistan is UTC+5 all year. The scene shows the hour it is in Hyderabad. */
export function lightInHyderabad(now = new Date()): Light {
  const hour = (now.getUTCHours() + 5 + now.getUTCMinutes() / 60) % 24;
  if (hour >= 7 && hour < 17) return 'day';
  if ((hour >= 5.75 && hour < 7) || (hour >= 17 && hour < 19)) return 'dusk';
  return 'night';
}
