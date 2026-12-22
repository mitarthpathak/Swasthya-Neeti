import { HELPLINES } from '../shared/helplines.js';

export { HELPLINES };

/** The project's own contact number. Set VITE_EXPERT_PHONE to change it, or to "none" to hide the button. */
const phone = import.meta.env.VITE_EXPERT_PHONE ?? '9587507407';
export const EXPERT_PHONE = phone === 'none' ? '' : phone;

/** Opens the phone's maps app. No location is read by this site. */
export const HOSPITAL_SEARCH_URL = 'https://www.google.com/maps/search/?api=1&query=hospital+near+me';
