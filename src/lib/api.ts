export class RequestError extends Error {
  code: string;
  missing?: number;

  constructor(code: string, missing?: number | null) {
    super(code);
    this.code = code;
    if (typeof missing === "number") this.missing = missing;
  }
}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    credentials: "include",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string; missing?: number | null };
  if (!response.ok) throw new RequestError(data.error || "REQUEST_FAILED", data.missing);
  return data as T;
}
