"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { TradeableSticker } from "@avalon/types";
import { apiFetch } from "@/lib/api";
import { rarityFrame } from "@/lib/rarity";
import { Button, Card, Input } from "./ui";

/** Modal para listar una estampilla propia en venta (Coronas). */
export function SellModal({
  onClose,
  onListed,
}: {
  onClose: () => void;
  onListed: () => void;
}) {
  const [stickers, setStickers] = useState<TradeableSticker[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [price, setPrice] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch<TradeableSticker[]>("/users/me/stickers")
      .then((all) => setStickers(all.filter((s) => !s.isLocked)))
      .catch((e) => setError(e.message));
  }, []);

  async function submit() {
    if (!selected || !price) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/marketplace/listings", {
        method: "POST",
        body: JSON.stringify({
          userStickerId: selected,
          priceCoronas: parseInt(price, 10),
        }),
      });
      onListed();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al listar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <Card className="max-h-[90vh] w-full max-w-2xl overflow-y-auto">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Vender estampilla</h2>
          <button onClick={onClose} className="text-faint hover:text-text">
            ✕
          </button>
        </div>

        {error && <p className="mb-3 text-sm text-red-400">{error}</p>}

        {stickers.length === 0 ? (
          <p className="text-faint">No tienes estampillas disponibles.</p>
        ) : (
          <div className="grid max-h-72 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
            {stickers.map((s) => {
              const sel = selected === s.userStickerId;
              return (
                <button
                  key={s.userStickerId}
                  onClick={() => setSelected(s.userStickerId)}
                  className="relative aspect-[5/7] overflow-hidden rounded-md p-[1.5px]"
                  style={{
                    background: sel ? "var(--accent)" : rarityFrame(s.rarity),
                    boxShadow: sel ? "0 0 0 2px var(--accent)" : undefined,
                  }}
                  title={`${s.name} #${s.serialNumber}`}
                >
                  <div className="relative h-full w-full overflow-hidden rounded-[4px]" style={{ background: "var(--surface)" }}>
                    <Image src={s.imageUrl} alt={s.name} fill sizes="80px" className="object-cover" />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex items-center gap-2">
          <Input
            type="number"
            min={1}
            placeholder="Precio en Coronas 👑"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          <Button onClick={submit} disabled={!selected || !price || busy}>
            {busy ? "Listando…" : "Listar"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
