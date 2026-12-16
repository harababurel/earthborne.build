import type { Card } from "@earthborne-build/shared";
import { MAX_EQUIP_VALUE } from "@earthborne-build/shared";
import { getCardColor } from "@/utils/card-utils";
import { cx } from "@/utils/cx";
import css from "./card-equip-load.module.css";

type Props = {
  card: Card;
};

const EQUIP_SLOTS = Array.from({ length: MAX_EQUIP_VALUE }, (_, i) => i + 1);

export function CardEquipLoad({ card }: Props) {
  if (card.equip_value == null) return null;
  const equipValue = card.equip_value;
  const colorCls = getCardColor(card);
  return (
    <div className={cx(css["equip-load"], colorCls)}>
      {EQUIP_SLOTS.map((slot) => (
        <span
          key={`equip-${slot}`}
          className={cx(
            css["equip-square"],
            slot <= equipValue && css["filled"],
          )}
        />
      ))}
    </div>
  );
}
