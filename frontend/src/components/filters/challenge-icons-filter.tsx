import { useTranslation } from "react-i18next";
import { useStore } from "@/store";
import {
  selectActiveListFilter,
  selectChallengeIconOptions,
  selectFilterChanges,
} from "@/store/selectors/lists";
import { isChallengeIconsFilterObject } from "@/store/slices/lists.type-guards";
import { assert } from "@/utils/assert";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import css from "./challenge-icons-filter.module.css";
import type { FilterProps } from "./filters.types";
import { FilterContainer } from "./primitives/filter-container";
import { useFilter } from "./primitives/filter-hooks";

const CHALLENGE_ICON_ORDER = ["sun", "mountain", "crest"] as const;

export function ChallengeIconsFilter(props: FilterProps) {
  const { id, resolvedDeck, targetDeck } = props;
  const { t } = useTranslation();

  const filter = useStore((state) => selectActiveListFilter(state, id));

  assert(
    isChallengeIconsFilterObject(filter),
    `ChallengeIconsFilter instantiated with '${filter?.type}'`,
  );

  const changes = useStore((state) =>
    selectFilterChanges(state, filter.type, filter.value),
  );
  const options = useStore((state) =>
    selectChallengeIconOptions(state, resolvedDeck, targetDeck),
  );

  const { onReset, onChange, onOpenChange, locked } = useFilter<string[]>(id);

  if (!options.length && !filter.value.length) return null;

  const optionCodes = new Set(options.map((o) => o.code));

  return (
    <FilterContainer
      changes={changes}
      locked={locked}
      onOpenChange={onOpenChange}
      onReset={onReset}
      open={filter.open}
      title={t("filters.challenge_icons.title")}
    >
      <ToggleGroup
        full
        disabled={locked}
        onValueChange={onChange}
        type="multiple"
        value={filter.value}
      >
        {CHALLENGE_ICON_ORDER.filter(
          (icon) => optionCodes.has(icon) || filter.value.includes(icon),
        ).map((icon) => {
          const label = t(`common.challenge.${icon}`);

          return (
            <ToggleGroupItem
              key={icon}
              aria-label={label}
              tooltip={label}
              value={icon}
            >
              <i aria-hidden="true" className={`core-${icon} ${css["icon"]}`} />
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
    </FilterContainer>
  );
}
