import { expect, it } from "vitest";
import {
  confirmBlocker,
  confirmationsOnSubmit,
  getUnresolvedFlagged,
  parseAndValidateFieldInput,
  updateFieldCorrection,
} from "./corrections";

it("records only changed values, including when retyping or reverting the original", () => {
  for (const [key, original, changed, raw] of [
    ["weight_kg", 70, 71, "70.0 kg"],
    ["left_arm_kg", 2.8, 2.9, "2.80 kg"],
    ["basal_metabolic_rate_kcal", 1500, 1600, "1500 kcal"],
  ] as const) {
    const parsed = parseAndValidateFieldInput(key, raw);
    expect(parsed.error).toBeNull();
    expect(updateFieldCorrection({}, key, parsed.value, original, parsed.unit)).toEqual({});

    const edited = updateFieldCorrection({}, key, changed, original, parsed.unit);
    expect(Object.values(edited)).toEqual([{ value: changed, unit: parsed.unit }]);
    expect(getUnresolvedFlagged([key], edited)).toEqual([]);

    const reverted = updateFieldCorrection(edited, key, parsed.value, original, parsed.unit);
    expect(reverted).toEqual({});
    expect(getUnresolvedFlagged([key], reverted)).toHaveLength(1);
    expect(getUnresolvedFlagged([key], reverted, [key])).toEqual([]);
  }

  expect(updateFieldCorrection({}, "weight_kg", 70, null, "kg"))
    .toEqual({ weight_kg: { value: 70, unit: "kg" } });
  expect(updateFieldCorrection({ left_arm_kg: { value: 2.9 } }, "left_arm_kg", 2.8, 2.8))
    .toEqual({});
  expect(updateFieldCorrection({ weight_kg: { value: 71 } }, "weight_kg", null, 70))
    .toEqual({});
});

it("blocks Confirm on blank, then invalid, then unchecked flagged values", () => {
  expect(confirmBlocker(["Weight"], ["Trunk"], ["Left Arm"])).toBe("Fill in: Weight.");
  expect(confirmBlocker([], ["Trunk", "Weight"], ["Left Arm"])).toBe("Fix: Trunk, Weight.");
  expect(confirmBlocker([], [], ["Left Arm"])).toBe("Check against your sheet: Left Arm.");
  expect(confirmBlocker([], [], [])).toBeNull();
});

it("confirms the four limb readings on Confirm, but not ones the person typed", () => {
  const limbs = ["left_arm_kg", "right_arm_kg", "left_leg_kg", "right_leg_kg"].map((k) => `segmental_lean.${k}`);
  expect(confirmationsOnSubmit([], []).sort()).toEqual([...limbs].sort());
  expect(confirmationsOnSubmit(["weight_kg", "left_arm_kg"], ["right_leg_kg"]).sort()).toEqual(
    ["weight_kg", ...limbs.filter((k) => !k.endsWith("right_leg_kg"))].sort(),
  );
});
