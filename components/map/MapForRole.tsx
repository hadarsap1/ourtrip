"use client";

import { useMember } from "@/lib/useMember";
import { MapScreen } from "./MapScreen";
import { VisitedScreen } from "./VisitedScreen";

/** Guests get the journey page ("where we've been", decision 84); the family
 *  keeps the working map. */
export function MapForRole() {
  const { member, memberLoading } = useMember();
  // wait for the role, so a guest never starts the full map first
  if (memberLoading && !member) return null;
  return member?.role === "guest" ? <VisitedScreen /> : <MapScreen />;
}
