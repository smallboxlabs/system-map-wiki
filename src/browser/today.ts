/** The day it is for whoever sits here, as it stands in the file of a question: "2026-12-29". */
export const today = (): string => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
