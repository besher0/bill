export const UnitType = {
  PIECE: "PIECE",
  KG: "KG",
} as const;

export type UnitType = (typeof UnitType)[keyof typeof UnitType];

export const unitTypeLabelAr: Record<UnitType, string> = {
  [UnitType.PIECE]: "قطعة",
  [UnitType.KG]: "كيلو",
};
