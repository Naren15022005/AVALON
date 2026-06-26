"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { AlbumSummary } from "@avalon/types";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { Button, Card } from "@/components/ui";

export default function ModerationPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [queue, setQueue] = useState<AlbumSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const q = await apiFetch<AlbumSummary[]>("/moderation/queue");
    setQueue(q);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    if (user.role !== "ADMIN") {
      router.push("/");
      return;
    }
    load().finally(() => setLoading(false));
  }, [user, authLoading, router, load]);

  async function moderate(id: string, action: "approve" | "reject") {
    setBusyId(id);
    try {
      await apiFetch(`/moderation/albums/${id}/${action}`, { method: "POST" });
      await load();
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading || loading) {
    return <p className="text-faint">Cargando cola…</p>;
  }

  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold">Moderación de UGC</h1>
      {queue.length === 0 ? (
        <p className="text-faint">No hay álbumes pendientes de revisión.</p>
      ) : (
        <div className="space-y-4">
          {queue.map((a) => (
            <Card key={a.id} className="flex items-center gap-4">
              <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                {a.coverImageUrl && (
                  <Image src={a.coverImageUrl} alt={a.title} fill sizes="128px" className="object-cover" />
                )}
              </div>
              <div className="flex-1">
                <p className="font-bold">{a.title}</p>
                <p className="text-sm text-faint">{a.description}</p>
                <p className="text-xs text-faint">
                  {a.stickerCount} estampillas
                </p>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => moderate(a.id, "approve")} disabled={busyId === a.id}>
                  Aprobar
                </Button>
                <Button variant="outline" onClick={() => moderate(a.id, "reject")} disabled={busyId === a.id}>
                  Rechazar
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
