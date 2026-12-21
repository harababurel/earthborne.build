import type { Card } from "@earthborne-build/shared";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useStore } from "@/store";
import {
  selectChallengeIconOptions,
  selectFilterChanges,
  selectListCards,
} from "@/store/selectors/lists";
import type { FilterKey } from "@/store/slices/lists.types";
import i18n from "@/utils/i18n";
import { ApproachIconsFilter } from "./approach-icons-filter";
import { ChallengeIconsFilter } from "./challenge-icons-filter";

describe("ChallengeIconsFilter", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("hides when no cards have challenge effects and no icons are selected", () => {
    const roleCard = makeCard({
      code: "role-1",
      name: "Artificer Role",
      category_id: "ranger",
      type_code: "role",
    });

    const filterId = setupList([roleCard], "challenge_icons");

    render(
      root,
      <ChallengeIconsFilter
        id={filterId}
        resolvedDeck={undefined}
        targetDeck={undefined}
      />,
    );

    expect(container.innerHTML).toBe("");
  });

  it("renders available options in canonical order with accessible names", () => {
    const cards = [
      makeCard({
        code: "path-crest",
        name: "Crest Being",
        category_id: "path",
        type_code: "being",
        challenge_crest: "Suffer 1 injury.",
      }),
      makeCard({
        code: "path-sun",
        name: "Sun Feature",
        category_id: "path",
        type_code: "feature",
        challenge_sun: "Suffer 1 fatigue.",
      }),
      makeCard({
        code: "path-mountain",
        name: "Mountain Being",
        category_id: "path",
        type_code: "being",
        challenge_mountain: "Exhaust this being.",
      }),
    ];

    const filterId = setupList(cards, "challenge_icons", { open: true });

    expect(
      selectChallengeIconOptions(useStore.getState(), undefined, undefined).map(
        (o) => o.code,
      ),
    ).toEqual(["sun", "mountain", "crest"]);

    render(
      root,
      <ChallengeIconsFilter
        id={filterId}
        resolvedDeck={undefined}
        targetDeck={undefined}
      />,
    );

    const toggles = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button[aria-pressed]"),
    );
    expect(toggles.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Sun",
      "Mountain",
      "Crest",
    ]);
    for (const toggle of toggles) {
      expect(toggle.querySelector("i")?.getAttribute("aria-hidden")).toBe(
        "true",
      );
    }
  });

  it("stays visible across tab switches so an active filter can be cleared without losing other filters", () => {
    const pathSun = makeCard({
      code: "path-sun",
      name: "Sunlit Path",
      category_id: "path",
      type_code: "being",
      traits: "Predator",
      challenge_sun: "Suffer 1 fatigue.",
    });
    const pathMountain = makeCard({
      code: "path-mountain",
      name: "Mountain Path",
      category_id: "path",
      type_code: "being",
      traits: "Predator",
      challenge_mountain: "Exhaust this being.",
    });
    const roleMatching = makeCard({
      code: "role-match",
      name: "Artificer",
      category_id: "ranger",
      type_code: "role",
      traits: "Predator",
    });
    const roleOther = makeCard({
      code: "role-other",
      name: "Explorer",
      category_id: "ranger",
      type_code: "role",
      traits: "Guide",
    });

    const filterId = setupList(
      [pathSun, pathMountain, roleMatching, roleOther],
      "challenge_icons",
      {
        open: true,
        systemFilter: (card) => card.category_id === "path",
      },
    );

    const traitFilterId = getFilterId("trait");
    useStore.getState().setFilterValue(traitFilterId, ["Predator"]);

    render(
      root,
      <ChallengeIconsFilter
        id={filterId}
        resolvedDeck={undefined}
        targetDeck={undefined}
      />,
    );

    // Select Sun while on Path tab.
    const sunButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Sun"]',
    );
    expect(sunButton).not.toBeNull();
    act(() => {
      sunButton?.click();
    });

    expect(
      selectListCards(useStore.getState(), undefined, undefined)?.cards.map(
        (c) => c.code,
      ),
    ).toEqual(["path-sun"]);
    expect(
      selectFilterChanges(useStore.getState(), "challenge_icons", []),
    ).toBe("");
    expect(
      selectFilterChanges(useStore.getState(), "challenge_icons", [
        "sun",
        "crest",
      ]),
    ).toBe("Sun or Crest");

    // Switch tab to Role cards (0 challenge effects -> options become empty).
    act(() => {
      useStore
        .getState()
        .setSystemFilter("test", (card) => card.type_code === "role");
    });

    expect(
      selectChallengeIconOptions(useStore.getState(), undefined, undefined),
    ).toEqual([]);
    expect(
      selectListCards(useStore.getState(), undefined, undefined)?.cards,
    ).toEqual([]);

    // Active Sun toggle and per-filter reset remain rendered.
    const activeSun = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Sun"]',
    );
    expect(activeSun).not.toBeNull();
    expect(activeSun?.getAttribute("aria-pressed")).toBe("true");
    expect(
      container.querySelector('button[aria-label="Reset filter"]'),
    ).not.toBeNull();

    // Clearing the active icon restores Role cards while preserving the trait filter.
    act(() => {
      activeSun?.click();
    });

    expect(container.innerHTML).toBe("");
    expect(
      selectListCards(useStore.getState(), undefined, undefined)?.cards.map(
        (c) => c.code,
      ),
    ).toEqual(["role-match"]);
  });

  it("keeps selected icons toggleable when options narrow to a partial subset", () => {
    const pathSun = makeCard({
      code: "path-sun",
      name: "Sun Card",
      category_id: "path",
      type_code: "being",
      challenge_sun: "Suffer 1 fatigue.",
    });
    const pathMountain = makeCard({
      code: "path-mountain",
      name: "Mountain Card",
      category_id: "path",
      type_code: "being",
      challenge_mountain: "Exhaust this being.",
    });

    const filterId = setupList([pathSun, pathMountain], "challenge_icons", {
      open: true,
    });
    useStore.getState().setFilterValue(filterId, ["sun"]);

    act(() => {
      useStore
        .getState()
        .setSystemFilter("test", (card) => card.code === "path-mountain");
    });

    render(
      root,
      <ChallengeIconsFilter
        id={filterId}
        resolvedDeck={undefined}
        targetDeck={undefined}
      />,
    );

    const toggles = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button[aria-pressed]"),
    );
    expect(
      toggles.map((button) => [
        button.getAttribute("aria-label"),
        button.getAttribute("aria-pressed"),
      ]),
    ).toEqual([
      ["Sun", "true"],
      ["Mountain", "false"],
    ]);
  });

  it("renders accessible names on ApproachIconsFilter toggle buttons", () => {
    const card = makeCard({
      code: "ranger-1",
      name: "Compass",
      category_id: "ranger",
      type_code: "gear",
      approach_conflict: 1,
      approach_exploration: 1,
    });

    const filterId = setupList([card], "approach_icons", { open: true });

    render(
      root,
      <ApproachIconsFilter
        id={filterId}
        resolvedDeck={undefined}
        targetDeck={undefined}
      />,
    );

    const toggles = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button[aria-pressed]"),
    );
    expect(toggles.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Conflict",
      "Exploration",
    ]);
  });
});

function render(root: Root, node: React.ReactNode) {
  act(() => {
    root.render(<I18nextProvider i18n={i18n}>{node}</I18nextProvider>);
  });
}

function makeCard(overrides: Partial<Card>): Card {
  return {
    code: "card-1",
    name: "Test Card",
    pack_code: "ebr",
    type_code: "being",
    ...overrides,
  };
}

function getFilterId(filterKey: FilterKey): number {
  const list = useStore.getState().lists["test"];
  const index = list?.filters.indexOf(filterKey) ?? -1;
  if (index < 0) {
    throw new Error(`Filter '${filterKey}' not found in list`);
  }
  return index;
}

function setupList(
  cards: Card[],
  filterKey: FilterKey,
  options?: { open?: boolean; systemFilter?: (card: Card) => boolean },
): number {
  useStore.setState(useStore.getInitialState(), true);

  const cardsByCode = Object.fromEntries(
    cards.map((card) => [card.code, card]),
  );

  useStore.setState((state) => ({
    metadata: {
      ...state.metadata,
      cards: cardsByCode,
      packs: {
        ebr: {
          code: "ebr",
          cycle_code: "ebr",
          name: "Core Set",
          real_name: "Core Set",
          position: 1,
          official: true,
        },
      },
    },
  }));

  useStore.getState().addList("test", undefined, {
    systemFilter: options?.systemFilter,
  });
  useStore.getState().setActiveList("test");

  const filterId = getFilterId(filterKey);

  if (options?.open) {
    useStore.getState().setFilterOpen(filterId, true);
  }

  return filterId;
}
