import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EXERCISE_PHOTO_NAMES, exercisePhotos } from "./exerciseMedia";

// Names must match the backend pool exactly, or the photo silently disappears.
const pool = readFileSync(join(__dirname, "../../src/inform/exercise_pool.py"), "utf8");
const poolNames = [...pool.matchAll(/name="([^"]+)"/g)].map((m) => m[1]);

describe("exercise photos", () => {
  it("covers every pool exercise except Burpees", () => {
    expect(poolNames.filter((n) => !exercisePhotos(n))).toEqual(["Burpees"]);
  });

  it("only names exercises that are in the pool", () => {
    expect(EXERCISE_PHOTO_NAMES.filter((n) => !poolNames.includes(n))).toEqual([]);
  });

  it("points at files that exist", () => {
    for (const name of EXERCISE_PHOTO_NAMES) {
      for (const src of exercisePhotos(name)!) {
        expect(existsSync(join(__dirname, "../public", src)), src).toBe(true);
      }
    }
  });
});
