import type { StaticImageData } from "next/image";
import battleship1 from "@/asset/battleship/battleship_1.png";
import battleship2 from "@/asset/battleship/battleship_2.png";
import battleship3 from "@/asset/battleship/battleship_3.png";
import battleship4 from "@/asset/battleship/battleship_4.png";
import carrier1 from "@/asset/carrier/carrier_1.png";
import carrier2 from "@/asset/carrier/carrier_2.png";
import carrier3 from "@/asset/carrier/carrier_3.png";
import carrier4 from "@/asset/carrier/carrier_4.png";
import carrier5 from "@/asset/carrier/carrier_5.png";
import cruiser1 from "@/asset/cruiser/cruiser_1.png";
import cruiser2 from "@/asset/cruiser/cruiser_2.png";
import cruiser3 from "@/asset/cruiser/cruiser_3.png";
import destroyer1 from "@/asset/destroyer/destroyer_1.png";
import destroyer2 from "@/asset/destroyer/destroyer_2.png";
import submarine1 from "@/asset/submarine/submarine_1.png";
import type { ShipPlacement } from "@/server/models/game";

export const SHIP_SPRITES = {
  carrier: [carrier1, carrier2, carrier3, carrier4, carrier5],
  battleship: [battleship1, battleship2, battleship3, battleship4],
  cruiser: [cruiser1, cruiser2, cruiser3],
  destroyer: [destroyer1, destroyer2],
  submarine: [submarine1],
} satisfies Record<ShipPlacement["type"], readonly StaticImageData[]>;
