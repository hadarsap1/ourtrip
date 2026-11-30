import type { ComponentType } from "react";
import {
  AttractionIcon,
  BagIcon,
  BedIcon,
  BudgetIcon,
  BusIcon,
  CoinIcon,
  PlaneIcon,
  RestaurantIcon,
  ShieldCheckIcon,
  SuitcaseIcon,
  type IconProps,
} from "@/components/icons";

/**
 * The icon tile of a budget category (Apple polish, 30/11/2026), by its
 * stable `key`; the label stays the family's own. Unknown keys get the
 * neutral tile, so a category added in Settings still looks at home.
 */
export function categoryLook(key: string | undefined): { Icon: ComponentType<IconProps>; tone: string } {
  switch (key) {
    case "food":
      return { Icon: RestaurantIcon, tone: "bg-cat-food" };
    case "lodging":
      return { Icon: BedIcon, tone: "bg-cat-lodging" };
    case "transport":
      return { Icon: BusIcon, tone: "bg-cat-transport" };
    case "fun":
    case "activities":
    case "attractions":
      return { Icon: AttractionIcon, tone: "bg-cat-activity" };
    case "shopping":
      return { Icon: BagIcon, tone: "bg-cat-shop" };
    case "flights":
      return { Icon: PlaneIcon, tone: "bg-cat-flight" };
    case "insurance":
      return { Icon: ShieldCheckIcon, tone: "bg-cat-ins" };
    case "prep":
      return { Icon: SuitcaseIcon, tone: "bg-cat-doc" };
    case "cash":
      return { Icon: CoinIcon, tone: "bg-warning" };
    default:
      return { Icon: BudgetIcon, tone: "bg-cat-other" };
  }
}
