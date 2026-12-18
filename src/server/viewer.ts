import { getIdentity } from "../../cursor/identity";

const COOKIE = "washup_viewer";

export type Viewer = { owner: string; cookie?: string };

function cookieValue(request: Request): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export async function resolveViewer(request: Request): Promise<Viewer> {
  const identity = await getIdentity(request);
  if (identity.verified) return { owner: identity.sub };
  const existing = cookieValue(request);
  if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return { owner: `anon:${existing}` };
  const id = crypto.randomUUID();
  return { owner: `anon:${id}`, cookie: id };
}

export function applyViewerCookie(response: Response, cookie: string | undefined): Response {
  if (!cookie) return response;
  response.headers.append(
    "set-cookie",
    `${COOKIE}=${cookie}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=31536000`,
  );
  return response;
}
