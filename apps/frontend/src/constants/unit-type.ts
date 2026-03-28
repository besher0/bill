export const UnitTypeValues = {
  PIECE: "PIECE",
  KG: "KG",
} as const;

export type UnitTypeValue = (typeof UnitTypeValues)[keyof typeof UnitTypeValues];
