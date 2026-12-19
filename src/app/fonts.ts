import { Inter_Tight, Instrument_Serif, IBM_Plex_Sans_Arabic, Amiri } from "next/font/google";

/** UI sans — a tighter, more geometric companion to the editorial serif. */
export const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap",
});

export const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

/**
 * Arabic companions. They sit after the Latin faces in the font stacks
 * (globals.css), so each script is drawn by its own family; the Arabic subset's
 * unicode-range means English pages only download them if Arabic text appears.
 */
export const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-arabic",
  display: "swap",
  preload: false,
});

export const amiri = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
  preload: false,
});

export const fontVariables = [interTight.variable, instrumentSerif.variable, plexArabic.variable, amiri.variable].join(" ");
