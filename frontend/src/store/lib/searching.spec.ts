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

const multiCard = {
  code: "c-multi",
  name: "Dozing Bearsloth",
  text: "Ambush.",
  challenge_sun: "Move this being along the way.",
  challenge_mountain: "Suffer 1 fatigue.",
  challenge_crest: "Exhaust this being. [right_arrow] Suffer 1 injury.",
} as any;

const challengeOnlyCard = {
  code: "c-challenge-only",
  name: "Wading Ursus",
  text: null,
  challenge_sun: "Discard 1 progress from this being.",
} as any;

const allCards = [
  sunCard,
  mountainCard,
  crestCard,
  plainCard,
  multiCard,
  challengeOnlyCard,
];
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
    ).toEqual(["c-sun", "c-multi"]);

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
    ).toEqual(["c-crest", "c-multi"]);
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
  it("matches specific challenge icons via short aliases and full field names", () => {
    expect(runBuildQl('sun = "fatigue"').map((c) => c.code)).toEqual(["c-sun"]);
    expect(
      runBuildQl('challenge_sun = "discard 1 progress"').map((c) => c.code),
    ).toEqual(["c-challenge-only"]);
    expect(runBuildQl('mountain = "exhaust"').map((c) => c.code)).toEqual([
      "c-mountain",
    ]);
    expect(
      runBuildQl('challenge_mountain = "fatigue"').map((c) => c.code),
    ).toEqual(["c-multi"]);
    expect(runBuildQl('crest = "injury"').map((c) => c.code)).toEqual([
      "c-crest",
      "c-multi",
    ]);
    expect(
      runBuildQl('challenge_crest == "[right_arrow] Suffer 1 injury."').map(
        (c) => c.code,
      ),
    ).toEqual(["c-multi"]);
  });

  it("matches across all challenge effects via challenge / ch and supports null checks", () => {
    expect(runBuildQl('ch = "suffer"').map((c) => c.code)).toEqual([
      "c-sun",
      "c-crest",
      "c-multi",
    ]);
    expect(runBuildQl("ch != null").map((c) => c.code)).toEqual([
      "c-sun",
      "c-mountain",
      "c-crest",
      "c-multi",
      "c-challenge-only",
    ]);
    expect(runBuildQl("challenge = null").map((c) => c.code)).toEqual([
      "c-plain",
    ]);
    expect(
      runBuildQl("sun != null & crest != null").map((c) => c.code),
    ).toEqual(["c-multi"]);
  });

  it("includes challenge effects when searching text / txt", () => {
    expect(runBuildQl('txt = "fatigue"').map((c) => c.code)).toEqual([
      "c-sun",
      "c-plain",
      "c-multi",
    ]);
    expect(runBuildQl('text = "injury"').map((c) => c.code)).toEqual([
      "c-crest",
      "c-multi",
    ]);
    expect(runBuildQl("text != null").map((c) => c.code)).toEqual([
      "c-sun",
      "c-mountain",
      "c-crest",
      "c-plain",
      "c-multi",
      "c-challenge-only",
    ]);
  });

  it("applies negation across all parts of multi-challenge and text arrays", () => {
    expect(runBuildQl('ch != "injury"').map((c) => c.code)).toEqual([
      "c-sun",
      "c-mountain",
      "c-plain",
      "c-challenge-only",
    ]);
    expect(runBuildQl('txt != "fatigue"').map((c) => c.code)).toEqual([
      "c-mountain",
      "c-crest",
      "c-challenge-only",
    ]);
    expect(
      runBuildQl('ch !? ["exhaust", "injury"]').map((c) => c.code),
    ).toEqual(["c-sun", "c-plain", "c-challenge-only"]);
  });

  it("supports exact and regex matching on challenge fields", () => {
    expect(runBuildQl("ch = /suffer \\d+ injury/").map((c) => c.code)).toEqual([
      "c-crest",
      "c-multi",
    ]);
    expect(runBuildQl('txt == "Suffer 1 fatigue."').map((c) => c.code)).toEqual(
      ["c-sun", "c-multi"],
    );
  });
});
