/** biome-ignore-all lint/suspicious/noExplicitAny: test code */

import { describe, expect, it } from "vitest";
import i18n from "@/utils/i18n";
import { fields } from "./buildql/fields";
import { Interpreter } from "./buildql/interpreter";
import { parse } from "./buildql/parser";
import { applySearch } from "./searching";

const sunCard = {
  code: "c-sun",
  name: "Sunlit Trail",
  text: "Move along the trail.",
  challenge_sun: "Suffer 1 fatigue.",
} as any;

const mountainCard = {
  code: "c-mountain",
  name: "Steep Ridge",
  text: "Climb carefully.",
  challenge_mountain: "Exhaust this feature.",
} as any;

const crestCard = {
  code: "c-crest",
  name: "Prowling Predator",
  text: "Ambush.",
  challenge_crest: "Suffer 1 injury.",
} as any;

const plainCard = {
  code: "c-plain",
  name: "Quiet Glade",
  text: "Soothe 1 fatigue.",
} as any;

const allCards = [sunCard, mountainCard, crestCard, plainCard];
const emptyMetadata = { cards: {} } as any;

function runBuildQl(query: string) {
  const ast = parse(query);
  const interpreter = new Interpreter({
    fields,
    fieldLookupContext: {
      deck: undefined,
      i18n,
      lookupTables: {} as any,
      matchBacks: false,
      metadata: emptyMetadata,
    },
  });

  return allCards.filter(interpreter.evaluate(ast));
}

describe("applySearch: challenge effects", () => {
  it("matches sun, mountain, and crest challenge text when includeGameText is enabled", () => {
    const base = {
      mode: "simple" as const,
      includeName: true,
      includeGameText: true,
      includeFlavor: false,
      includeBacks: false,
    };

    expect(
      applySearch(
        { ...base, value: "suffer 1 fatigue" },
        allCards,
        emptyMetadata,
      ).map((c) => c.code),
    ).toEqual(["c-sun"]);

    expect(
      applySearch(
        { ...base, value: "exhaust this feature" },
        allCards,
        emptyMetadata,
      ).map((c) => c.code),
    ).toEqual(["c-mountain"]);

    expect(
      applySearch(
        { ...base, value: "suffer 1 injury" },
        allCards,
        emptyMetadata,
      ).map((c) => c.code),
    ).toEqual(["c-crest"]);
  });

  it("does not match challenge text when includeGameText is disabled", () => {
    const result = applySearch(
      {
        mode: "simple",
        value: "suffer 1 injury",
        includeName: true,
        includeGameText: false,
        includeFlavor: false,
        includeBacks: false,
      },
      allCards,
      emptyMetadata,
    );

    expect(result).toEqual([]);
  });
});

describe("BuildQL: challenge effect fields", () => {
  it("matches specific challenge icons via sun, mountain, and crest", () => {
    expect(runBuildQl('sun = "fatigue"').map((c) => c.code)).toEqual(["c-sun"]);
    expect(runBuildQl('mountain = "exhaust"').map((c) => c.code)).toEqual([
      "c-mountain",
    ]);
    expect(runBuildQl('crest = "injury"').map((c) => c.code)).toEqual([
      "c-crest",
    ]);
  });

  it("matches across all challenge effects via challenge / ch and supports null checks", () => {
    expect(runBuildQl('ch = "suffer"').map((c) => c.code)).toEqual([
      "c-sun",
      "c-crest",
    ]);
    expect(runBuildQl("ch != null").map((c) => c.code)).toEqual([
      "c-sun",
      "c-mountain",
      "c-crest",
    ]);
    expect(runBuildQl("challenge = null").map((c) => c.code)).toEqual([
      "c-plain",
    ]);
  });

  it("includes challenge effects when searching text / txt", () => {
    expect(runBuildQl('txt = "fatigue"').map((c) => c.code)).toEqual([
      "c-sun",
      "c-plain",
    ]);
    expect(runBuildQl('text = "injury"').map((c) => c.code)).toEqual([
      "c-crest",
    ]);
  });
});
