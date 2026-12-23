/** A chance in percent as "so many out of ten people", never zero. */
export const inTen = (chance: number) => Math.max(1, Math.round(chance / 10));
