// Thin client for the API. Every response is the envelope
// { isSuccess, value, errors: [{ code, description, type }] }.

export interface ApiErrorItem {
  code: string;
  description: string;
  type: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public errors: ApiErrorItem[],
  ) {
    super(errors[0]?.description ?? `Request failed (${status})`);
    this.name = "ApiError";
  }

  get code(): string {
    return this.errors[0]?.code ?? "Unknown";
  }

  has(code: string): boolean {
    return this.errors.some((error) => error.code === code);
  }
}

type SessionListener = (reason: "expired" | "password-change") => void;

let sessionListener: SessionListener | null = null;

/** The auth provider registers here to hear about sessions that ended on the server. */
export function onSessionEvent(listener: SessionListener | null) {
  sessionListener = listener;
}

// The header is the CSRF defence the API requires on state-changing requests.
const baseHeaders = { "X-Requested-With": "XMLHttpRequest" };

// Calls that must not trigger a silent refresh: they are the session machinery itself.
const noRefresh = ["/auth/login", "/auth/refresh", "/auth/logout", "/auth/forgot-password", "/auth/reset-password"];

let refreshing: Promise<boolean> | null = null;

/** One refresh at a time, shared by every request that hit a 401 meanwhile. */
function refreshSession(): Promise<boolean> {
  refreshing ??= fetch("/api/auth/refresh", { method: "POST", headers: baseHeaders, credentials: "same-origin" })
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  return fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    headers: body !== undefined && !isForm ? { ...baseHeaders, "Content-Type": "application/json" } : baseHeaders,
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
  });
}

async function toError(response: Response): Promise<ApiError> {
  try {
    const payload = await response.json();
    if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
      return new ApiError(response.status, payload.errors);
    }
  } catch {
    // Not JSON (for example a proxy error page): fall through to the generic error.
  }
  const code = response.status === 429 ? "Too_Many_Requests" : response.status >= 500 ? "Server_Error" : "Request_Failed";
  return new ApiError(response.status, [{ code, description: `Request failed (${response.status})`, type: "Failure" }]);
}

async function execute(method: string, path: string, body?: unknown): Promise<Response> {
  let response: Response;
  try {
    response = await send(method, path, body);
  } catch {
    throw new ApiError(0, [{ code: "Network_Error", description: "The server could not be reached.", type: "Failure" }]);
  }

  if (response.status === 401 && !noRefresh.some((prefix) => path.startsWith(prefix))) {
    // The access token lasts minutes; renew it once and repeat the request.
    if (await refreshSession()) {
      response = await send(method, path, body);
    }
    if (response.status === 401) {
      sessionListener?.("expired");
    }
  }

  if (!response.ok) {
    const error = await toError(response);
    if (error.has("Password_Change_Required")) {
      sessionListener?.("password-change");
    }
    throw error;
  }

  return response;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await execute(method, path, body);
  const payload = await response.json();
  return payload.value as T;
}

export type QueryValue = string | number | boolean | null | undefined;

/** Builds "path?a=1&b=2", leaving out empty values. */
export function withQuery(path: string, query: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body ?? {}),
  delete: <T>(path: string) => request<T>("DELETE", path),
  upload: <T>(path: string, form: FormData) => request<T>("POST", path, form),

  /** Fetches a file through the authenticated session and hands it to the browser as a download. */
  async download(path: string, fallbackName: string) {
    const response = await execute("GET", path);
    const disposition = response.headers.get("Content-Disposition") ?? "";
    const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
    const plain = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
    const name = encoded ? decodeURIComponent(encoded) : (plain ?? fallbackName);

    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
