"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { AlbumSummary } from "@avalon/types";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { Card } from "@/components/ui";

export default function HomePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [albums, setAlbums] = useState<AlbumSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    apiFetch<AlbumSummary[]>("/albums")
      .then(setAlbums)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [user, authLoading, router]);

  if (authLoading || loading) {
    return <p className="text-faint">Cargando álbumes…</p>;
  }

  return (
    <div>
      <h1 className="mb-1 font-display text-[34px] text-text">Descubrir álbumes</h1>
      <p className="mb-6 text-sm text-muted">
        Colecciona estampillas y completa tu álbum.
      </p>

      {error && <p className="text-red-400">{error}</p>}

      {albums.length === 0 ? (
        <p className="text-faint">No hay álbumes publicados todavía.</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((album) => (
            <Link key={album.id} href={`/albums/${album.id}`}>
              <Card className="group overflow-hidden p-0 transition-transform hover:-translate-y-1">
                <div className="relative aspect-[16/9]" style={{ background: "var(--surface-2)" }}>
                  {album.coverImageUrl && (
                    <Image
                      src={album.coverImageUrl}
                      alt={album.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 360px"
                      className="object-cover transition-transform group-hover:scale-105"
                    />
                  )}
                </div>
                <div className="p-5">
                  <h2 className="font-display text-xl text-text">{album.title}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">
                    {album.description}
                  </p>
                  <p className="mt-2.5 text-xs text-faint">
                    {album.stickerCount} estampillas
                  </p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
