import type { UserRole } from "../enums";

/** Logro derivado del historial del usuario. */
export interface Achievement {
  id: string;
  label: string;
  unlocked: boolean;
}

/** Perfil público de un usuario. */
export interface PublicProfile {
  username: string;
  role: UserRole;
  joinedAt: string;
  totalCopies: number; // estampillas poseídas (incluye repetidas)
  distinctStickers: number; // estampillas distintas
  albumsCompleted: number;
  achievements: Achievement[];
}

/** Entrada de un leaderboard. */
export interface LeaderboardEntry {
  username: string;
  value: number;
  rank: number;
}

export type LeaderboardMetric = "stickers_owned" | "albums_completed";

/** Ítem del feed de actividad global. */
export interface FeedItem {
  type: "ALBUM_COMPLETED" | "MARKET_SALE";
  username: string;
  detail: string;
  at: string;
}
