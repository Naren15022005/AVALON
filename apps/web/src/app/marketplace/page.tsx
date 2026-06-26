"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { ListingDto, Rarity, WalletBalance } from "@avalon/types";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import {
  FOIL_OVERLAY,
  isFoil,
  rarityArt,
  rarityColor,
  rarityLabel,
} from "@/lib/rarity";
import { Button, Card, CurrencyChip, Input } from "@/components/ui";
import { SellModal } from "@/components/sell-modal";

const RARITIES: Rarity[] = ["COMMON", "RARE", "EPIC", "LEGENDARY", "SPECIAL"];
const PAGE = 24;

export default function MarketplacePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [listings, setListings] = useState<ListingDto[]>([]);
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [rarity, setRarity] = useState<Rarity | "">("");
  const [maxPrice, setMaxPrice] = useState("");
  const [loading, setLoading] = useState(true);
  const [showSell, setShowSell] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const load = useCallback(
    async (off = 0, append = false) => {
      const params = new URLSearchParams();
      if (rarity) params.set("rarity", rarity);
      if (maxPrice) params.set("maxPrice", maxPrice);
      params.set("limit", String(PAGE));
      params.set("offset", String(off));
      const [list, bal] = await Promise.all([
        apiFetch<ListingDto[]>(`/marketplace/listings?${params.toString()}`),
        apiFetch<WalletBalance>("/wallet/balance"),
      ]);
      setListings((prev) => (append ? [...prev, ...list] : list));
      setBalance(bal);
      setHasMore(list.length === PAGE);
      setOffset(off);
    },
    [rarity, maxPrice],
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    load().finally(() => setLoading(false));
  }, [user, authLoading, router, load]);

  async function buy(listing: ListingDto) {
    setBusyId(listing.id);
    setError(null);
    try {
      await apiFetch(`/marketplace/listings/${listing.id}/buy`, {
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al comprar");
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading || loading) {
    return <p className="text-faint">Cargando mercado…</p>;
  }

  return (
    <div>
      {showSell && (
        <SellModal
          onClose={() => setShowSell(false)}
          onListed={() => {
            setShowSell(false);
            load();
          }}
        />
      )}

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[34px] text-text">Mercado</h1>
          <p className="mt-1 text-sm text-muted">
            Compra y vende estampillas con la comunidad. Precios en{" "}
            <span className="font-semibold text-accent">Coronas</span>.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {balance && <CurrencyChip kind="coronas" value={balance.coronasBalance} />}
          <Button variant="outline" onClick={() => setShowSell(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            Vender estampilla
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[230px_1fr]">
        {/* Rail de filtros */}
        <Card className="h-fit md:sticky md:top-[88px]">
          <div className="mb-3.5 text-xs uppercase tracking-[1.5px] text-faint">
            Rareza
          </div>
          <div className="mb-5 flex flex-col gap-1">
            <FilterRow active={rarity === ""} dot="var(--muted)" label="Todas" onClick={() => setRarity("")} />
            {RARITIES.map((r) => (
              <FilterRow
                key={r}
                active={rarity === r}
                dot={rarityColor(r)}
                label={rarityLabel(r)}
                onClick={() => setRarity(r)}
              />
            ))}
          </div>
          <div className="mb-3 text-xs uppercase tracking-[1.5px] text-faint">
            Precio máx. (Coronas)
          </div>
          <Input
            type="number"
            placeholder="Sin límite"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
        </Card>

        {/* Listados */}
        <div>
          {error && <p className="mb-4 text-sm text-red-400">{error}</p>}
          {listings.length === 0 ? (
            <p className="text-faint">No hay listados que coincidan.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {listings.map((l) => {
                const isMine = l.sellerId === user!.id;
                const canBuy =
                  !isMine && balance && balance.coronasBalance >= l.priceCoronas;
                const color = rarityColor(l.rarity);
                return (
                  <Card key={l.id} className="overflow-hidden p-0">
                    <div
                      className="relative flex aspect-[5/4] items-center justify-center"
                      style={{ background: rarityArt(l.rarity) }}
                    >
                      {isFoil(l.rarity) && (
                        <div className="av-holo pointer-events-none absolute inset-0" style={{ background: FOIL_OVERLAY }} />
                      )}
                      <Image src={l.imageUrl} alt={l.name} fill sizes="200px" className="object-cover" />
                      <div
                        className="absolute left-2 top-2 z-[3] rounded-md px-2 py-0.5 text-[10px] font-medium backdrop-blur-sm"
                        style={{ color, background: "color-mix(in srgb, var(--bg) 60%, transparent)" }}
                      >
                        {rarityLabel(l.rarity)}
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="truncate font-display text-[14.5px] text-text">{l.name}</div>
                      <div className="mb-2.5 text-[11px] text-faint">
                        {l.albumTitle} · @{l.sellerUsername}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 font-semibold tabular-nums text-accent">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                            <path d="M4 8l3.5 3L12 5l4.5 6L20 8l-1.5 9h-13L4 8z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                          </svg>
                          {l.priceCoronas}
                        </span>
                        <Button
                          onClick={() => buy(l)}
                          disabled={busyId === l.id || !canBuy}
                          className="px-3.5 py-1.5 text-xs"
                        >
                          {isMine ? "Tuyo" : busyId === l.id ? "…" : canBuy ? "Comprar" : "Sin saldo"}
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {hasMore && (
            <div className="mt-6 flex justify-center">
              <Button variant="outline" onClick={() => load(offset + PAGE, true)}>
                Cargar más
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterRow({
  active,
  dot,
  label,
  onClick,
}: {
  active: boolean;
  dot: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left text-[13px] font-medium transition-colors"
      style={{
        background: active ? "var(--surface-2)" : "transparent",
        color: active ? "var(--text)" : "var(--muted)",
      }}
    >
      <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: dot, boxShadow: `0 0 7px ${dot}` }} />
      {label}
    </button>
  );
}
