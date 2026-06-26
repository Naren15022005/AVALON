"use client";

import Image from "next/image";
import type { TradeDto, TradeItemDto } from "@avalon/types";
import { cn } from "@/lib/utils";
import { rarityFrame } from "@/lib/rarity";
import { Button, Card } from "./ui";

const STATUS_LABEL: Record<TradeDto["status"], string> = {
  PENDING: "Pendiente",
  ACCEPTED: "Aceptado",
  REJECTED: "Rechazado",
  CANCELLED: "Cancelado",
  EXPIRED: "Expirado",
};

const STATUS_COLOR: Record<TradeDto["status"], string> = {
  PENDING: "bg-amber-400/20 text-amber-300",
  ACCEPTED: "bg-emerald-500/20 text-emerald-300",
  REJECTED: "bg-red-500/20 text-red-300",
  CANCELLED: "bg-surface-2 text-muted",
  EXPIRED: "bg-surface-2 text-muted",
};

function MiniSticker({ item }: { item: TradeItemDto }) {
  return (
    <div
      className="relative aspect-[5/7] w-16 overflow-hidden rounded-md p-[1.5px]"
      style={{ background: rarityFrame(item.rarity) }}
      title={`${item.name} #${item.serialNumber}`}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[5px]" style={{ background: "var(--surface)" }}>
        <Image src={item.imageUrl} alt={item.name} fill sizes="64px" className="object-cover" />
      </div>
    </div>
  );
}

export function TradeCard({
  trade,
  perspective,
  onAccept,
  onReject,
  onCancel,
  busy,
}: {
  trade: TradeDto;
  perspective: "incoming" | "outgoing";
  onAccept?: () => void;
  onReject?: () => void;
  onCancel?: () => void;
  busy?: boolean;
}) {
  // En la bandeja de entrada, "la suya" es la del proponente.
  const theirItems =
    perspective === "incoming" ? trade.proposerItems : trade.receiverItems;
  const yourItems =
    perspective === "incoming" ? trade.receiverItems : trade.proposerItems;
  const other =
    perspective === "incoming" ? trade.proposerUsername : trade.receiverUsername;

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-muted">
          {perspective === "incoming" ? "De" : "Para"}{" "}
          <span className="font-semibold text-text">{other}</span>
        </p>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-xs font-bold",
            STATUS_COLOR[trade.status],
          )}
        >
          {STATUS_LABEL[trade.status]}
        </span>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div>
          <p className="mb-1 text-xs text-faint">
            {perspective === "incoming" ? "Recibes" : "Ofreces"}
          </p>
          <div className="flex flex-wrap gap-1">
            {theirItems.map((it) => (
              <MiniSticker key={it.userStickerId} item={it} />
            ))}
          </div>
        </div>
        <span className="text-2xl text-faint">⇄</span>
        <div>
          <p className="mb-1 text-xs text-faint">
            {perspective === "incoming" ? "Entregas" : "Pides"}
          </p>
          <div className="flex flex-wrap gap-1">
            {yourItems.map((it) => (
              <MiniSticker key={it.userStickerId} item={it} />
            ))}
          </div>
        </div>
      </div>

      {trade.status === "PENDING" && (
        <div className="mt-4 flex gap-2">
          {perspective === "incoming" ? (
            <>
              <Button onClick={onAccept} disabled={busy}>
                Aceptar
              </Button>
              <Button variant="outline" onClick={onReject} disabled={busy}>
                Rechazar
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={onCancel} disabled={busy}>
              Cancelar
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
