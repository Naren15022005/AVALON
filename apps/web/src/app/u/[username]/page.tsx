"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { PublicProfile } from "@avalon/types";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { Card } from "@/components/ui";

export default function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = use(params);
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    apiFetch<PublicProfile>(`/profiles/${username}`)
      .then(setProfile)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [username, user, authLoading, router]);

  if (authLoading || loading) {
    return <p className="text-faint">Cargando perfil…</p>;
  }
  if (error) return <p className="text-red-400">{error}</p>;
  if (!profile) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{profile.username}</h1>
        <p className="text-sm text-faint">
          {profile.role} · desde {profile.joinedAt.slice(0, 10)}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card className="text-center">
          <p className="text-2xl font-black text-amber-400">{profile.distinctStickers}</p>
          <p className="text-xs text-faint">distintas</p>
        </Card>
        <Card className="text-center">
          <p className="text-2xl font-black text-fuchsia-400">{profile.totalCopies}</p>
          <p className="text-xs text-faint">copias</p>
        </Card>
        <Card className="text-center">
          <p className="text-2xl font-black text-emerald-400">{profile.albumsCompleted}</p>
          <p className="text-xs text-faint">álbumes</p>
        </Card>
      </div>

      <div>
        <h2 className="mb-3 text-xl font-semibold">Logros</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {profile.achievements.map((a) => (
            <Card
              key={a.id}
              className={a.unlocked ? "border-amber-500/40" : "opacity-40"}
            >
              <span className="mr-2">{a.unlocked ? "🏆" : "🔒"}</span>
              {a.label}
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
