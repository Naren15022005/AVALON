"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  AlbumDetail,
  OpenPackResult,
  PackDto,
  WalletBalance,
} from "@avalon/types";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { StickerCard } from "@/components/sticker-card";
import { Button, ProgressBar } from "@/components/ui";
import { PackOpening } from "@/components/pack-opening";

export default function AlbumDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [album, setAlbum] = useState<AlbumDetail | null>(null);
  const [packs, setPacks] = useState<PackDto[]>([]);
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<OpenPackResult | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [detail, packList, bal] = await Promise.all([
      apiFetch<AlbumDetail>(`/albums/${id}`),
      apiFetch<PackDto[]>(`/albums/${id}/packs`),
      apiFetch<WalletBalance>("/wallet/balance"),
    ]);
    setAlbum(detail);
    setPacks(packList);
    setBalance(bal);
  }, [id]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    load()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [user, authLoading, router, load]);

  async function openPack(pack: PackDto) {
    setError(null);
    setBusy(true);
    try {
      const result = await apiFetch<OpenPackResult>(
        `/packs/${pack.id}/open`,
        {
          method: "POST",
          // Clave de idempotencia única por apertura (anti doble-tap).
          idempotencyKey: crypto.randomUUID(),
        },
      );
      setOpening(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al abrir el sobre");
    } finally {
      setBusy(false);
    }
  }

  if (authLoading || loading) {
    return <p className="text-faint">Cargando colección…</p>;
  }
  if (error && !album) return <p className="text-red-400">{error}</p>;
  if (!album) return null;

  return (
    <div>
      {opening && (
        <PackOpening
          result={opening}
          onClose={() => {
            setOpening(null);
            load(); // refrescar colección + balance tras abrir
          }}
        />
      )}

      {/* Migas */}
      <div className="mb-4 flex items-center gap-2 text-[13px] text-faint">
        <span className="cursor-pointer" onClick={() => router.push("/")}>Descubrir</span>
        <span className="text-faintest">/</span>
        <span className="text-text">{album.title}</span>
      </div>

      {/* Hero del álbum */}
      <div
        className="relative mb-6 flex flex-wrap items-end justify-between gap-7 overflow-hidden rounded-[20px] p-7"
        style={{
          background:
            "linear-gradient(120deg, var(--accent-soft), var(--teal-soft) 70%)",
          border: "1px solid var(--border)",
        }}
      >
        <div className="relative max-w-[560px]">
          <div
            className="mb-3.5 inline-block rounded-full px-2.5 py-1 text-[11px] uppercase tracking-[2px] text-accent"
            style={{ border: "1px solid var(--accent-border)" }}
          >
            Álbum oficial
          </div>
          <h1 className="font-display text-[40px] leading-[1.05] text-text">{album.title}</h1>
          <p className="mt-2.5 max-w-[460px] text-[14.5px] leading-relaxed text-muted">
            {album.description}
          </p>
          <div className="mt-5 max-w-[460px]">
            <ProgressBar value={album.ownedDistinct} max={album.totalDistinct} />
          </div>
        </div>

        {/* Sobres */}
        <div className="relative flex flex-wrap gap-3">
          {packs.map((pack) => {
            const canAfford = balance && balance.gemasBalance >= pack.priceGemas;
            return (
              <Button
                key={pack.id}
                onClick={() => openPack(pack)}
                disabled={busy || !canAfford}
                className="px-5 py-3.5 text-[15px]"
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
                  <path d="M4 8l8-4 8 4v9l-8 4-8-4V8z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                  <path d="M4 8l8 4 8-4M12 12v9" stroke="currentColor" strokeWidth="1.6" />
                </svg>
                {busy ? "Abriendo…" : `${pack.name} · ${pack.priceGemas}`}
              </Button>
            );
          })}
        </div>
      </div>

      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
        {album.stickers.map((s) => (
          <StickerCard
            key={s.id}
            name={s.name}
            number={s.number}
            imageUrl={s.imageUrl}
            rarity={s.rarity}
            owned={s.state !== "MISSING"}
            ownedCount={s.ownedCount}
          />
        ))}
      </div>
    </div>
  );
}
