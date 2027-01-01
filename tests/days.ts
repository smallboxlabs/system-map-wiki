// Days from today, for the tests of what ends by itself. The hub counts them in Greenwich, and a test has to be right on every day.

const A_DAY = 86_400_000;
const then = (days: number) => new Date(Date.now() + days * A_DAY);
/** As a file says it: "2027-01-07". */
export const dayIn = (days: number): string => then(days).toISOString().slice(0, 10);
/** As people read it: "7 January 2027". */
export const inDays = (days: number): string => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(then(days));
