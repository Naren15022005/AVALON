"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { TradeableSticker, TradeDto } from "@avalon/types";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui";
import { TradeCard } from "@/components/trade-card";
import { ProposeTrade } from "@/components/propose-trade";

export default function TradesPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<"incoming" | "outgoing">("incoming");
  const [incoming, setIncoming] = useState<TradeDto[]>([]);
  const [outgoing, setOutgoing] = useState<TradeDto[]>([]);
  const [myStickers, setMyStickers] = useState<TradeableSticker[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showPropose, setShowPropose] = useState(false);

  const load = useCallback(async () => {
    const [inc, out, mine] = await Promise.all([
      apiFetch<TradeDto[]>("/trades?box=incoming"),
      apiFetch<TradeDto[]>("/trades?box=outgoing"),
      apiFetch<TradeableSticker[]>("/users/me/stickers"),
    ]);
    setIncoming(inc);
    setOutgoing(out);
    setMyStickers(mine);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    load().finally(() => setLoading(false));
  }, [user, authLoading, router, load]);

  async function act(id: string, action: "accept" | "reject" | "cancel") {
    setBusyId(id);
    try {
      await apiFetch(`/trades/${id}/${action}`, { method: "POST" });
      await load();
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading || loading) {
    return <p className="text-faint">Cargando intercambios…</p>;
  }

  const list = tab === "incoming" ? incoming : outgoing;

  return (
    <div>
      {showPropose && (
        <ProposeTrade
          myStickers={myStickers}
          onClose={() => setShowPropose(false)}
          onCreated={() => {
            setShowPropose(false);
            setTab("outgoing");
            load();
          }}
        />
      )}

      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold">Intercambios</h1>
        <Button onClick={() => setShowPropose(true)}>Nuevo intercambio</Button>
      </div>

      <div className="mb-4 flex gap-2">
        <Button
          variant={tab === "incoming" ? "primary" : "ghost"}
          onClick={() => setTab("incoming")}
        >
          Recibidos ({incoming.length})
        </Button>
        <Button
          variant={tab === "outgoing" ? "primary" : "ghost"}
          onClick={() => setTab("outgoing")}
        >
          Enviados ({outgoing.length})
        </Button>
      </div>

      {list.length === 0 ? (
        <p className="text-faint">No hay intercambios aquí.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {list.map((t) => (
            <TradeCard
              key={t.id}
              trade={t}
              perspective={tab}
              busy={busyId === t.id}
              onAccept={() => act(t.id, "accept")}
              onReject={() => act(t.id, "reject")}
              onCancel={() => act(t.id, "cancel")}
            />
          ))}
        </div>
      )}
    </div>
  );
}
