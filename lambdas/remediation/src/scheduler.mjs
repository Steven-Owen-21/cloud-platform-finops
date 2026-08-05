/**
 * Scheduler module — determines business hours for ECS scaling decisions.
 * Business hours: 08:00–18:00 UTC, Monday to Friday.
 */

/**
 * Determines whether the given date/time falls within business hours.
 * Business hours are defined as 08:00–18:00 UTC, Monday through Friday.
 *
 * @param {Date} date - The timestamp to evaluate
 * @returns {boolean} true if within business hours, false otherwise
 */
export function isBusinessHours(date) {
  const dayOfWeek = date.getUTCDay(); // 0 = Sunday, 6 = Saturday
  const hour = date.getUTCHours();

  // Weekends are never business hours
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return false;
  }

  // Business hours: 08:00 (inclusive) to 18:00 (exclusive)
  return hour >= 8 && hour < 18;
}
