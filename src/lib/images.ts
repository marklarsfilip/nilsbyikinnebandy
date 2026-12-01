import localTeamLogos from "./team-logos.json";

const teamLogos: Record<string, string> = localTeamLogos;

/** Prefer the small local copy (see scripts/fetch-team-logos.mjs), fall back to the IBIS original. */
export const teamLogo = (url?: string) => (url ? teamLogos[url] ?? url : undefined);

/** IBIS serves a generic silhouette for players without a photo; treat that as "no photo". */
export const playerPhoto = (url?: string) => (url && !url.includes("avatar_profile") ? url : undefined);

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .filter((_, index, all) => index === 0 || index === all.length - 1)
    .join("")
    .toUpperCase();
