/**
 * Health readings people can log at home, with the range each must fall in to
 * be accepted and a plain reading of what the number means for an adult.
 *
 * Bands follow widely published adult thresholds (fever from 38 °C, high blood
 * pressure from 140/90 with crisis from 180/120, low oxygen below 94%, low
 * sugar below 70 mg/dL). They are a nudge to get checked, not a diagnosis.
 */

/** @typedef {'temperature' | 'bloodPressure' | 'sugar' | 'oxygen' | 'pulse' | 'weight'} VitalType */
/** @typedef {'ok' | 'watch' | 'urgent' | 'emergency' | 'info'} VitalLevel */

export const VITALS = {
  temperature: { label: 'Temperature', unit: '°F', min: 86, max: 113, step: 0.1 },
  bloodPressure: {
    label: 'Blood pressure',
    unit: 'mmHg',
    min: 50,
    max: 280,
    step: 1,
    secondary: { min: 30, max: 180 },
  },
  sugar: { label: 'Blood sugar', unit: 'mg/dL', min: 20, max: 700, step: 1 },
  oxygen: { label: 'Oxygen (SpO₂)', unit: '%', min: 50, max: 100, step: 1 },
  pulse: { label: 'Pulse', unit: 'per min', min: 25, max: 250, step: 1 },
  weight: { label: 'Weight', unit: 'kg', min: 1, max: 350, step: 0.1 },
};

export const VITAL_TYPES = /** @type {VitalType[]} */ (Object.keys(VITALS));

/**
 * @param {string} type
 * @param {number} value
 * @param {number | null | undefined} [value2] diastolic pressure, for blood pressure only
 * @returns {{ level: VitalLevel, message: string }}
 */
export function assessVital(type, value, value2) {
  switch (type) {
    case 'temperature':
      if (value >= 104) return { level: 'urgent', message: 'Very high fever. See a doctor today.' };
      if (value >= 100.4) return { level: 'watch', message: 'Fever. Rest, drink fluids and check again.' };
      if (value < 95) return { level: 'urgent', message: 'Dangerously low. Keep warm and get medical help.' };
      return { level: 'ok', message: 'Within the usual range.' };
    case 'bloodPressure': {
      const diastolic = value2 ?? 0;
      if (value >= 180 || diastolic >= 120)
        return {
          level: 'urgent',
          message:
            'Very high. Rest 5 minutes and measure again. If still this high, see a doctor today. With chest pain, breathlessness or weakness, call 112.',
        };
      if (value >= 140 || diastolic >= 90)
        return { level: 'watch', message: 'High. Measure on another day and show a doctor.' };
      if (value < 90 || (diastolic > 0 && diastolic < 60))
        return { level: 'watch', message: 'On the low side. See a doctor if you feel dizzy or faint.' };
      if (value >= 130 || diastolic >= 85)
        return { level: 'watch', message: 'A little above ideal. Measure again on another day.' };
      return { level: 'ok', message: 'Within the usual range.' };
    }
    case 'sugar':
      if (value < 54)
        return { level: 'emergency', message: 'Dangerously low. Take sugar or juice now if awake, and get help.' };
      if (value < 70)
        return { level: 'urgent', message: 'Low. Take sugar or juice now and check again in 15 minutes.' };
      if (value > 300) return { level: 'urgent', message: 'Very high. See a doctor today.' };
      if (value >= 200) return { level: 'watch', message: 'High. Show this reading to a doctor.' };
      if (value > 140)
        return { level: 'watch', message: 'May be high, depending on when you last ate. Ask a health worker.' };
      return { level: 'ok', message: 'Not low, and not in the high range.' };
    case 'oxygen':
      if (value < 90) return { level: 'emergency', message: 'Dangerously low. Call 112 or 108 now.' };
      if (value < 94)
        return { level: 'urgent', message: 'Low. Measure again with warm hands. If still low, see a doctor now.' };
      return { level: 'ok', message: 'Within the usual range.' };
    case 'pulse':
      if (value < 40 || value > 130)
        return { level: 'urgent', message: 'Rest and measure again. If it stays like this, see a doctor today.' };
      if (value < 60 || value > 100)
        return { level: 'watch', message: 'Outside the usual resting range of 60 to 100.' };
      return { level: 'ok', message: 'Within the usual resting range.' };
    default:
      return { level: 'info', message: '' };
  }
}
