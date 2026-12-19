import { en } from "./en";
import { ar } from "./ar";
import type { Locale } from "../config";

export type Dictionary = typeof en;

export const dictionaries: Record<Locale, Dictionary> = { en, ar };
