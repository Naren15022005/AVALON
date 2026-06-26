"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FeedItem, LeaderboardEntry, LeaderboardMetric } from "@avalon/types";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { Button, Card } from "@/components/ui";

export default function LeaderboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [metric, setMetric] = useState<LeaderboardMetric>("stickers_owned");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [lb, f] = await Promise.all([
      apiFetch<LeaderboardEntry[]>(`/leaderboard?metric=${metric}`),
      apiFetch<FeedItem[]>("/feed"),
    ]);
    setEntries(lb);
    setFeed(f);
  }, [metric]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    load().finally(() => setLoading(false));
  }, [user, authLoading, router, load]);

  if (authLoading || loading) {
    return <p className="text-faint">Cargando…</p>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <h1 className="mb-4 text-3xl font-bold">Ranking</h1>
        <div className="mb-4 flex gap-2">
          <Button
            variant={metric === "stickers_owned" ? "primary" : "ghost"}
            onClick={() => setMetric("stickers_owned")}
          >
            Estampillas
          </Button>
          <Button
            variant={metric === "albums_completed" ? "primary" : "ghost"}
            onClick={() => setMetric("albums_completed")}
          >
            Álbumes completados
          </Button>
        </div>
        <Card className="divide-y divide-[color:var(--border)] p-0">
          {entries.length === 0 ? (
            <p className="p-4 text-faint">Aún no hay datos.</p>
          ) : (
            entries.map((e) => (
              <Link
                key={e.username}
                href={`/u/${e.username}`}
                className="flex items-center justify-between p-3 hover:bg-[color:var(--surface-2)]"
              >
                <span>
                  <span className="mr-3 inline-block w-6 text-right font-bold text-amber-400">
                    {e.rank}
                  </span>
                  {e.username}
                </span>
                <span className="font-semibold text-text">{e.value}</span>
              </Link>
            ))
          )}
        </Card>
      </div>

      <div>
        <h2 className="mb-4 text-xl font-bold">Actividad</h2>
        <div className="space-y-2">
          {feed.length === 0 ? (
            <p className="text-faint">Sin actividad reciente.</p>
          ) : (
            feed.map((f, i) => (
              <Card key={i} className="text-sm">
                <Link href={`/u/${f.username}`} className="font-semibold text-amber-300">
                  {f.username}
                </Link>{" "}
                <span className="text-muted">{f.detail}</span>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
