"use client";

import { useState } from "react";
import Image from "next/image";
import type { TradeableSticker, TradePartner } from "@avalon/types";
import { apiFetch, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { rarityFrame } from "@/lib/rarity";
import { Button, Card, Input } from "./ui";

function SelectableGrid({
  stickers,
  selected,
  onToggle,
}: {
  stickers: TradeableSticker[];
  selected: Set<string>;
  onToggle: (id: string) => void;
}) {
  return (
    <div className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto pr-1">
      {stickers.map((s) => {
        const isSel = selected.has(s.userStickerId);
        return (
          <button
            key={s.userStickerId}
            disabled={s.isLocked}
            onClick={() => onToggle(s.userStickerId)}
            className={cn(
              "relative aspect-[5/7] overflow-hidden rounded-md p-[1.5px] transition",
              s.isLocked && "cursor-not-allowed opacity-30",
            )}
            style={{
              background: isSel ? "var(--accent)" : rarityFrame(s.rarity),
              boxShadow: isSel ? "0 0 0 2px var(--accent)" : undefined,
            }}
            title={s.isLocked ? "Bloqueada" : `${s.name} #${s.serialNumber}`}
          >
            <div className="relative h-full w-full overflow-hidden rounded-[4px]" style={{ background: "var(--surface)" }}>
              <Image src={s.imageUrl} alt={s.name} fill sizes="80px" className="object-cover" />
            </div>
            {isSel && (
              <span
                className="absolute right-1 top-1 z-10 rounded-full px-1 text-[10px] font-bold"
                style={{ background: "var(--accent)", color: "var(--on-accent)" }}
              >
                ✓
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function ProposeTrade({
  myStickers,
  onClose,
  onCreated,
}: {
  myStickers: TradeableSticker[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [username, setUsername] = useState("");
  const [partner, setPartner] = useState<TradePartner | null>(null);
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [theirs, setTheirs] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function toggle(set: Set<string>, setter: (s: Set<string>) => void, id: string) {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setter(next);
  }

  async function findPartner() {
    setError(null);
    setPartner(null);
    setTheirs(new Set());
    try {
      const p = await apiFetch<TradePartner>(
        `/users/${encodeURIComponent(username.trim())}/partner`,
      );
      setPartner(p);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se encontró el usuario");
    }
  }

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await apiFetch("/trades", {
        method: "POST",
        body: JSON.stringify({
          receiverId: partner!.id,
          proposerStickerIds: [...mine],
          receiverStickerIds: [...theirs],
        }),
      });
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al crear el trade");
    } finally {
      setBusy(false);
    }
  }

  const canSubmit = partner && mine.size > 0 && theirs.size > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <Card className="max-h-[90vh] w-full max-w-3xl overflow-y-auto">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Proponer intercambio</h2>
          <button onClick={onClose} className="text-faint hover:text-text">
            ✕
          </button>
        </div>

        <div className="mb-4 flex gap-2">
          <Input
            placeholder="Usuario con quien intercambiar"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && findPartner()}
          />
          <Button variant="outline" onClick={findPartner}>
            Buscar
          </Button>
        </div>

        {error && <p className="mb-3 text-sm text-red-400">{error}</p>}

        {partner && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-semibold text-text">
                Tu oferta ({mine.size})
              </p>
              <SelectableGrid
                stickers={myStickers}
                selected={mine}
                onToggle={(id) => toggle(mine, setMine, id)}
              />
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold text-text">
                De {partner.username} ({theirs.size})
              </p>
              <SelectableGrid
                stickers={partner.stickers}
                selected={theirs}
                onToggle={(id) => toggle(theirs, setTheirs, id)}
              />
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={!canSubmit || busy}>
            {busy ? "Enviando…" : "Enviar propuesta"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
