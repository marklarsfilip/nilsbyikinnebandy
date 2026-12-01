import { query } from "@solidjs/router";

export type SolidSportGame = {
  title: string;
  slug: string;
  start_at: number;
  end_at?: number;
  is_live?: boolean;
  is_live_and_started?: boolean;
  has_livestream?: boolean;
  home_score?: number | null;
  away_score?: number | null;
  home_team?: { name?: string } | null;
  away_team?: { name?: string } | null;
  location?: { name?: string } | null;
  groups?: Array<{ name?: string }> | null;
};

export type GamesResult = { games: SolidSportGame[]; unavailable: boolean };

export const getGames = query(async (): Promise<GamesResult> => {
  "use server";
  try {
    const response = await fetch(
      "https://solidsport.com/api/play_v1/timeline_objects/collections/games?company=nilsbyik&page=1&per_page=100&include_games_without_livestreams=true",
    );
    if (!response.ok) return { games: [], unavailable: true };
    const games = (await response.json()) as SolidSportGame[];
    return { games: Array.isArray(games) ? games : [], unavailable: false };
  } catch {
    return { games: [], unavailable: true };
  }
}, "solidSportGames");

export type Standing = {
  position: number;
  name: string;
  logo?: string;
  played: number;
  wins?: number;
  draws?: number;
  losses?: number;
  goalsVsGoalsAgainst?: string;
  goalsDifference?: number;
  points: number;
  subdomain?: string;
};

export const getStandings = query(async (): Promise<Standing[] | null> => {
  "use server";
  try {
    const response = await fetch(
      "https://api.solidsport.com/v1/standings/getFromEventReferenceV2?externalSystemId=ibis_floorball&eventReference=44050",
    );
    if (!response.ok) return null;
    const data = (await response.json()) as { rows?: Standing[] };
    return data.rows ?? null;
  } catch {
    return null;
  }
}, "solidSportStandings");

export type PlayerStat = {
  id: number;
  image?: string;
  name: string;
  teamName: string;
  gamesPlayed: number;
  goals: number;
  assists: number;
  penaltyMinutes: number;
  points: number;
};

export type PlayerStatsResult = {
  eventName: string;
  season: string;
  players: PlayerStat[];
} | null;

export const getNilsbyPlayerStats = query(async (): Promise<PlayerStatsResult> => {
  "use server";
  try {
    const response = await fetch(
      "https://api.solidsport.com/v1/standings/event/44050/playerstats?externalSystem=ibis_floorball",
    );
    if (!response.ok) return null;
    const data = (await response.json()) as {
      details?: { name?: string; season?: string };
      rows?: PlayerStat[];
    };
    const players = (data.rows ?? [])
      .filter((player) => player.teamName.trim().toLowerCase() === "nilsby ik")
      .sort((a, b) => b.points - a.points || b.goals - a.goals || b.assists - a.assists);
    return {
      eventName: data.details?.name ?? "Herrar Division 5 Västra",
      season: data.details?.season ?? "",
      players,
    };
  } catch {
    return null;
  }
}, "solidSportNilsbyPlayerStats");

export const sortGames = (games: SolidSportGame[]) =>
  [...games].sort((a, b) => a.start_at - b.start_at);

export const formatGameDate = (timestamp: number, withTime = true) =>
  new Intl.DateTimeFormat("sv-SE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "Europe/Stockholm",
  }).format(new Date(timestamp * 1000));
