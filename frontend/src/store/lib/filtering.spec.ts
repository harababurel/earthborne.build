/** biome-ignore-all lint/suspicious/noExplicitAny: test code */

import { beforeAll, describe, expect, it } from "vitest";
import type { StoreApi } from "zustand";
import { getMockStore } from "@/test/get-mock-store";
import {
  selectLookupTables,
  selectStaticBuildQlInterpreter,
} from "../selectors/shared";
import type { StoreState } from "../slices";
import type { InvestigatorAccessConfig } from "./filtering";
import {
  filterChallengeIcons,
  filterInvestigatorAccess,
  filterOwnership,
  filterProperties,
  filterRangerCards,
  filterStartingCards,
} from "./filtering";

describe("filter: ranger cards", () => {
  it("excludes role and aspect cards from the ranger card section", () => {
    expect(
      filterRangerCards({
        category_id: "ranger",
        type_code: "gear",
      } as any),
    ).toBe(true);

    expect(
      filterRangerCards({
        category_id: "ranger",
        type_code: "role",
      } as any),
    ).toBe(false);

    expect(
      filterRangerCards({
        category_id: "ranger",
        type_code: "aspect",
      } as any),
    ).toBe(false);
  });
});

describe("filter: starting cards", () => {
  it("includes background, specialty, and personality cards", () => {
    for (const category of ["background", "specialty", "personality"]) {
      expect(filterStartingCards({ category, type_code: "gear" } as any)).toBe(
        true,
      );
    }
  });

  it("excludes rewards, maladies, roles, and uncategorized cards", () => {
    expect(
      filterStartingCards({ category: "reward", type_code: "gear" } as any),
    ).toBe(false);
    expect(
      filterStartingCards({
        category: "malady",
        type_code: "attachment",
      } as any),
    ).toBe(false);
    expect(
      filterStartingCards({ category: "specialty", type_code: "role" } as any),
    ).toBe(false);
    expect(
      filterStartingCards({ category: null, type_code: "aspect" } as any),
    ).toBe(false);
  });

  it("is applied through the properties filter", () => {
    const filter = filterProperties({ starting: true }, {} as any);
    expect(filter?.({ category: "background", type_code: "gear" } as any)).toBe(
      true,
    );
    expect(filter?.({ category: "reward", type_code: "gear" } as any)).toBe(
      false,
    );
  });
});

describe("filter: challenge icons", () => {
  it("returns undefined when no icons are selected", () => {
    expect(filterChallengeIcons([])).toBeUndefined();
  });

  it("matches cards with any selected challenge effect", () => {
    const sunOnly = { challenge_sun: "Suffer 1 fatigue." } as any;
    const mountainOnly = { challenge_mountain: "Exhaust this being." } as any;
    const crestOnly = { challenge_crest: "Suffer 1 injury." } as any;
    const sunAndCrest = {
      challenge_sun: "Move this being.",
      challenge_crest: "Suffer 1 injury.",
    } as any;
    const allThree = {
      challenge_sun: "Move.",
      challenge_mountain: "Exhaust.",
      challenge_crest: "Injure.",
    } as any;
    const none = { text: "No challenge effects." } as any;
    const emptyStrings = {
      challenge_sun: "",
      challenge_mountain: null,
      challenge_crest: undefined,
    } as any;

    const sunFilter = filterChallengeIcons(["sun"]);
    expect(sunFilter?.(sunOnly)).toBe(true);
    expect(sunFilter?.(mountainOnly)).toBe(false);
    expect(sunFilter?.(sunAndCrest)).toBe(true);
    expect(sunFilter?.(allThree)).toBe(true);
    expect(sunFilter?.(none)).toBe(false);
    expect(sunFilter?.(emptyStrings)).toBe(false);

    const multiFilter = filterChallengeIcons(["mountain", "crest"]);
    expect(multiFilter?.(sunOnly)).toBe(false);
    expect(multiFilter?.(mountainOnly)).toBe(true);
    expect(multiFilter?.(crestOnly)).toBe(true);
    expect(multiFilter?.(sunAndCrest)).toBe(true);
    expect(multiFilter?.(allThree)).toBe(true);
    expect(multiFilter?.(none)).toBe(false);
    expect(multiFilter?.(emptyStrings)).toBe(false);
  });
});

describe("filter: investigator access", () => {
  let store: StoreApi<StoreState>;

  function _applyFilter(
    state: StoreState,
    code: string,
    target: string,
    config?: InvestigatorAccessConfig,
  ) {
    const buildQlInterpreter = selectStaticBuildQlInterpreter(state);

    return filterInvestigatorAccess(
      state.metadata.cards[code],
      buildQlInterpreter,
      config,
    )?.(state.metadata.cards[target]);
  }

  beforeAll(async () => {
    store = await getMockStore();
  });

  describe("ownership", () => {
    it("handles case: pack owned", () => {
      const state = store.getState();
      expect(
        filterOwnership({
          card: state.metadata.cards["51007"],
          metadata: state.metadata,
          lookupTables: selectLookupTables(state),
          collection: { rtdwl: true },
          showAllCards: false,
        }),
      ).toBeTruthy();
    });
  });
});
