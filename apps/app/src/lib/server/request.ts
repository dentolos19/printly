/** The browser reaches the API here, on the same address as the app. */
export const API_URL = "/api";

/** The server refused an image because it looks copyrighted. The message is the reason to show. */
export class CopyrightError extends Error {}

/** Uses the reason the server gave, which is either plain text or JSON with a message. */
async function buildError(response: Response, fallback: string): Promise<Error> {
  const isText = response.headers.get("Content-Type")?.startsWith("text/plain");
  const body: unknown = await (isText ? response.text() : response.json()).catch(() => null);
  if (typeof body === "string") return new Error(body || fallback);
  if (typeof body !== "object" || body === null) return new Error(fallback);

  const reason = "message" in body ? body.message : "error" in body ? body.error : null;
  const message = typeof reason === "string" ? reason : fallback;
  return "isCopyrightViolation" in body && body.isCopyrightViolation ? new CopyrightError(message) : new Error(message);
}

/** Waits for a request, and throws the server's reason if it failed. */
export async function send(request: Response | Promise<Response>, fallback: string): Promise<Response> {
  const response = await request;
  if (!response.ok) throw await buildError(response, fallback);
  return response;
}

/** Waits for a request and reads the JSON it returns. */
export async function sendForJson<T>(request: Response | Promise<Response>, fallback: string): Promise<T> {
  const response = await send(request, fallback);
  return response.json();
}

export function jsonRequest(method: "PATCH" | "POST" | "PUT", body: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

/** Builds a query string from the values that are set, or nothing when none are. */
export function toQuery(values: Record<string, string | number | boolean | undefined>): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.append(name, String(value));
  }
  return params.size > 0 ? `?${params}` : "";
}
