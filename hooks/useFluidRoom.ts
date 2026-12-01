import { useSyncExternalStore } from "react";
import {
  getFluidServer,
  getFluidShown,
  getFluidWanted,
  subscribeFluid,
} from "@/lib/fluidRoom";

/** Whether the fluid room is mounted on /profile. See lib/fluidRoom. */
export function useFluidShown() {
  return useSyncExternalStore(subscribeFluid, getFluidShown, getFluidServer);
}

/** What the header toggle says, ahead of the crossfade. */
export function useFluidWanted() {
  return useSyncExternalStore(subscribeFluid, getFluidWanted, getFluidServer);
}
