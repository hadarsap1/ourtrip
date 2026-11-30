import { MapForRole } from "@/components/map/MapForRole";
import type { Metadata } from "next";
import { strings } from "@/lib/strings";

export const metadata: Metadata = { title: strings.pageTitles.map };

export default function MapPage() {
  return <MapForRole />;
}
