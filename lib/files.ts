/** Vercel rejects request bodies over 4.5 MB, so uploads stay safely below that. */
export const MAX_FILE_MB = 4;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
