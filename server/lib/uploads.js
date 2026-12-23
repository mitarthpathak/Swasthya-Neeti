/** Vercel rejects request bodies over 4.5 MB before they reach us, so stay under that everywhere. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
