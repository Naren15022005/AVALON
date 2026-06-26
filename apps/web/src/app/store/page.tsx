"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  CosmeticDto,
  EntitlementsDto,
  SubscriptionPlan,
  WalletBalance,
} from "@avalon/types";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { Button, Card } from "@/components/ui";

const PLANS: { plan: SubscriptionPlan; name: string; price: number; desc: string }[] = [
  { plan: "PREMIUM", name: "Premium", price: 500, desc: "Sin ads, cooldowns rápidos, cosméticos." },
  { plan: "STUDIO_PRO", name: "Studio Pro", price: 1000, desc: "Álbumes ilimitados y herramientas de creador." },
];

export default function StorePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [cosmetics, setCosmetics] = useState<CosmeticDto[]>([]);
  const [ent, setEnt] = useState<EntitlementsDto | null>(null);
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [cos, e, bal] = await Promise.all([
      apiFetch<CosmeticDto[]>("/store/cosmetics"),
      apiFetch<EntitlementsDto>("/store/entitlements"),
      apiFetch<WalletBalance>("/wallet/balance"),
    ]);
    setCosmetics(cos);
    setEnt(e);
    setBalance(bal);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    load().finally(() => setLoading(false));
  }, [user, authLoading, router, load]);

  async function buyCosmetic(c: CosmeticDto) {
    setBusy(c.id);
    try {
      await apiFetch(`/store/cosmetics/${c.id}/buy`, {
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
      });
      await load();
    } finally {
      setBusy(null);
    }
  }

  async function buyPlan(plan: SubscriptionPlan) {
    setBusy(plan);
    try {
      await apiFetch("/store/subscriptions/buy", {
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({ plan }),
      });
      await load();
    } finally {
      setBusy(null);
    }
  }

  if (authLoading || loading) {
    return <p className="text-faint">Cargando tienda…</p>;
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Tienda</h1>
        <span className="text-amber-400">💎 {balance?.gemasBalance ?? 0}</span>
      </div>

      {/* Suscripciones */}
      <section>
        <h2 className="mb-3 text-xl font-semibold">Suscripciones</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {PLANS.map((p) => {
            const active =
              (p.plan === "PREMIUM" && ent?.premium) ||
              (p.plan === "STUDIO_PRO" && ent?.studioPro);
            return (
              <Card key={p.plan}>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-bold">{p.name}</p>
                    <p className="text-sm text-faint">{p.desc}</p>
                  </div>
                  {active && (
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-300">
                      Activo
                    </span>
                  )}
                </div>
                <Button
                  className="mt-3"
                  variant="outline"
                  disabled={busy === p.plan}
                  onClick={() => buyPlan(p.plan)}
                >
                  💎 {p.price} / 30 días {active ? "(renovar)" : ""}
                </Button>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Cosméticos */}
      <section>
        <h2 className="mb-3 text-xl font-semibold">Cosméticos</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {cosmetics.map((c) => (
            <Card key={c.id}>
              <p className="font-semibold">{c.name}</p>
              <p className="text-xs text-faint">{c.type}</p>
              <Button
                className="mt-3 w-full px-2 py-1 text-xs"
                variant={c.owned ? "ghost" : "primary"}
                disabled={busy === c.id}
                onClick={() => buyCosmetic(c)}
              >
                {c.owned ? "Adquirido" : `💎 ${c.priceGemas}`}
              </Button>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
