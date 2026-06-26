"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AlbumSummary, Rarity } from "@avalon/types";
import { useAuth } from "@/lib/auth";
import { apiFetch, uploadImage } from "@/lib/api";
import { rarityLabel } from "@/lib/rarity";
import { Button, Card, Input } from "@/components/ui";

const RARITIES: Rarity[] = ["COMMON", "RARE", "EPIC", "LEGENDARY", "SPECIAL"];

const STATUS_BADGE: Record<string, string> = {
  DRAFT: "bg-surface-2 text-text",
  PENDING_REVIEW: "bg-amber-400/20 text-amber-300",
  PUBLISHED: "bg-emerald-500/20 text-emerald-300",
  ARCHIVED: "bg-red-500/20 text-red-300",
};

export default function StudioPage() {
  const { user, loading: authLoading, becomeCreator } = useAuth();
  const router = useRouter();
  const [albums, setAlbums] = useState<AlbumSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (user?.role === "COLLECTOR") {
      setAlbums([]);
      return;
    }
    const mine = await apiFetch<AlbumSummary[]>("/creator/albums");
    setAlbums(mine);
  }, [user?.role]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    load().finally(() => setLoading(false));
  }, [user, authLoading, router, load]);

  async function createAlbum() {
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/creator/albums", {
        method: "POST",
        body: JSON.stringify({ title }),
      });
      setTitle("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  if (authLoading || loading) {
    return <p className="text-faint">Cargando…</p>;
  }

  // Usuario aún no es creador: ofrecer alta.
  if (user && user.role === "COLLECTOR") {
    return (
      <div className="mx-auto mt-12 max-w-md text-center">
        <h1 className="mb-2 text-3xl font-bold">Avalon Studio</h1>
        <p className="mb-6 text-faint">
          Crea tus propios álbumes y estampillas. Hazte creador para empezar.
        </p>
        <Button onClick={() => becomeCreator().then(load)}>
          Convertirme en creador
        </Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold">Avalon Studio</h1>

      <Card className="mb-8">
        <h2 className="mb-3 font-semibold">Nuevo álbum</h2>
        <div className="flex gap-2">
          <Input
            placeholder="Título del álbum"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Button onClick={createAlbum} disabled={!title || busy}>
            Crear
          </Button>
        </div>
        {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      </Card>

      <div className="space-y-4">
        {albums.length === 0 ? (
          <p className="text-faint">Aún no tienes álbumes.</p>
        ) : (
          albums.map((a) => (
            <AlbumRow key={a.id} album={a} onChange={load} />
          ))
        )}
      </div>
    </div>
  );

  function AlbumRow({
    album,
    onChange,
  }: {
    album: AlbumSummary;
    onChange: () => void;
  }) {
    const [open, setOpen] = useState(false);
    return (
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <p className="font-bold">{album.title}</p>
            <p className="text-xs text-faint">
              {album.stickerCount} estampillas
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_BADGE[album.status]}`}
            >
              {album.status}
            </span>
            {album.status === "DRAFT" && (
              <Button variant="outline" onClick={() => setOpen(!open)}>
                {open ? "Cerrar" : "Editar"}
              </Button>
            )}
          </div>
        </div>
        {open && album.status === "DRAFT" && (
          <>
            <StickerEditor album={album} onChange={onChange} />
            <PackEditor album={album} />
          </>
        )}
      </Card>
    );
  }

  function StickerEditor({
    album,
    onChange,
  }: {
    album: AlbumSummary;
    onChange: () => void;
  }) {
    const [name, setName] = useState("");
    const [number, setNumber] = useState("");
    const [rarity, setRarity] = useState<Rarity>("COMMON");
    const [supply, setSupply] = useState("100");
    const [file, setFile] = useState<File | null>(null);
    const [adding, setAdding] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    async function addSticker() {
      if (!file) {
        setErr("Sube una imagen");
        return;
      }
      setAdding(true);
      setErr(null);
      try {
        const imageUrl = await uploadImage(file);
        await apiFetch(`/creator/albums/${album.id}/stickers`, {
          method: "POST",
          body: JSON.stringify({
            name,
            imageUrl,
            number: parseInt(number, 10),
            rarity,
            weight: 100 - RARITIES.indexOf(rarity) * 20,
            totalSupply: parseInt(supply, 10),
          }),
        });
        setName("");
        setNumber("");
        setFile(null);
        await onChange();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Error");
      } finally {
        setAdding(false);
      }
    }

    async function submit() {
      try {
        await apiFetch(`/creator/albums/${album.id}/submit`, { method: "POST" });
        await onChange();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Error");
      }
    }

    return (
      <div className="mt-4 space-y-3 border-t border-[color:var(--border)] pt-4">
        <p className="text-sm font-semibold text-text">Estampillas</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Input placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} />
          <Input type="number" placeholder="Nº" value={number} onChange={(e) => setNumber(e.target.value)} />
          <select
            value={rarity}
            onChange={(e) => setRarity(e.target.value as Rarity)}
            className="rounded-lg border border-[color:var(--border)] bg-surface-2 px-2 text-sm"
          >
            {RARITIES.map((r) => (
              <option key={r} value={r}>
                {rarityLabel(r)}
              </option>
            ))}
          </select>
          <Input type="number" placeholder="Supply" value={supply} onChange={(e) => setSupply(e.target.value)} />
        </div>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="text-sm text-muted"
        />
        {err && <p className="text-sm text-red-400">{err}</p>}
        <div className="flex gap-2">
          <Button onClick={addSticker} disabled={!name || !number || adding}>
            {adding ? "Subiendo…" : "Añadir estampilla"}
          </Button>
          <Button variant="outline" onClick={submit}>
            Enviar a revisión
          </Button>
        </div>
      </div>
    );
  }

  function PackEditor({ album }: { album: AlbumSummary }) {
    const [name, setName] = useState("Sobre");
    const [price, setPrice] = useState("100");
    const [count, setCount] = useState("5");
    const [done, setDone] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    async function createPack() {
      setErr(null);
      try {
        await apiFetch(`/creator/albums/${album.id}/packs`, {
          method: "POST",
          body: JSON.stringify({
            name,
            priceGemas: parseInt(price, 10),
            stickerCount: parseInt(count, 10),
          }),
        });
        setDone(true);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Error");
      }
    }

    return (
      <div className="mt-4 space-y-3 border-t border-[color:var(--border)] pt-4">
        <p className="text-sm font-semibold text-text">Sobres</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Input placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} />
          <Input type="number" placeholder="Precio 💎" value={price} onChange={(e) => setPrice(e.target.value)} />
          <Input type="number" placeholder="Nº estampillas" value={count} onChange={(e) => setCount(e.target.value)} />
        </div>
        {err && <p className="text-sm text-red-400">{err}</p>}
        <Button variant="outline" onClick={createPack}>
          {done ? "Sobre creado ✓" : "Crear sobre"}
        </Button>
      </div>
    );
  }
}
