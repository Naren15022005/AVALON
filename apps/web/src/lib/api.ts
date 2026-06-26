/**
 * Cliente HTTP mínimo para la API de Avalon.
 * Adjunta el JWT (guardado en localStorage) y normaliza errores.
 */
const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

const TOKEN_KEY = "avalon_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Intenta rotar el access token usando el refresh (cookie httpOnly). */
async function tryRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { accessToken: string };
    setToken(body.accessToken);
    return true;
  } catch {
    return false;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { idempotencyKey?: string; _retried?: boolean } = {},
): Promise<T> {
  const { idempotencyKey, _retried, ...init } = options;
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");

  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (idempotencyKey) headers.set("Idempotency-Key", idempotencyKey);

  // credentials: include → envía/recibe la cookie del refresh token.
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  // Access token expirado: intenta refrescar una vez y reintenta.
  if (res.status === 401 && !_retried && !path.startsWith("/auth/")) {
    if (await tryRefresh()) {
      return apiFetch<T>(path, { ...options, _retried: true });
    }
  }

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = Array.isArray(body.message)
        ? body.message.join(", ")
        : (body.message ?? message);
    } catch {
      /* respuesta sin cuerpo JSON */
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/**
 * Sube una imagen al storage vía presigned URL y devuelve la URL pública.
 * 1) pide la URL firmada a la API, 2) hace PUT del archivo al storage.
 */
export async function uploadImage(
  file: File,
  folder = "stickers",
): Promise<string> {
  const { uploadUrl, fields, publicUrl } = await apiFetch<{
    uploadUrl: string;
    fields: Record<string, string>;
    publicUrl: string;
  }>("/storage/presign", {
    method: "POST",
    body: JSON.stringify({ contentType: file.type, folder }),
  });

  // Presigned POST: el storage valida tamaño y tipo según la política firmada.
  const form = new FormData();
  Object.entries(fields).forEach(([k, v]) => form.append(k, v));
  form.append("file", file);

  const res = await fetch(uploadUrl, { method: "POST", body: form });
  if (!res.ok) throw new ApiError(res.status, "Error subiendo la imagen");

  return publicUrl;
}
