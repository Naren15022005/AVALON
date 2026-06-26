import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import type { LeaderboardMetric } from "@avalon/types";
import { SocialService } from "./social.service";

@Controller()
@UseGuards(JwtAuthGuard)
export class SocialController {
  constructor(private readonly social: SocialService) {}

  /** Perfil público de un usuario. */
  @Get("profiles/:username")
  profile(@Param("username") username: string) {
    return this.social.getProfile(username);
  }

  /** Leaderboard (?metric=stickers_owned|albums_completed). */
  @Get("leaderboard")
  leaderboard(@Query("metric") metric?: string) {
    const m: LeaderboardMetric =
      metric === "albums_completed" ? "albums_completed" : "stickers_owned";
    return this.social.getLeaderboard(m);
  }

  /** Feed de actividad global. */
  @Get("feed")
  feed() {
    return this.social.getFeed();
  }
}
