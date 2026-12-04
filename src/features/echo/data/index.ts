import type { EchoMission } from "../types/echo.types";
import { mission01 } from "./mission01";
import { mission02 } from "./mission02";
import { mission03 } from "./mission03";

export const ECHO_MISSIONS: readonly EchoMission[] = [
  mission01,
  mission02,
  mission03,
] as const;

export { mission01, mission02, mission03 };
