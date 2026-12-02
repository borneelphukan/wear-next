import type {
  AdminSettings,
  DashboardStats,
  DeleteResponse,
  EventsResponse,
  EventStats,
  LoginRequest,
  LoginResponse,
  RegisterAdminRequest,
  UserDetail,
  UsersResponse,
  WardrobeResponse,
  WardrobeStats,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function url(path: string) {
  return `${API_BASE}${path}`;
}

async function parseError(response: Response): Promise<ApiError> {
  let message = `Request failed (${response.status})`;
  try {
    const data = await response.json();
    const detail = data?.message ?? data?.error;
    if (Array.isArray(detail)) {
      message = detail.join(", ");
    } else if (typeof detail === "string") {
      message = detail;
    }
  } catch {
    // Response had no JSON body; keep the status message.
  }
  return new ApiError(message, response.status);
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string } = {},
): Promise<T> {
  const { token, headers, ...init } = options;

  const response = await fetch(url(path), {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  if (!response.ok) {
    throw await parseError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

function query(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export function loginAdmin(body: LoginRequest) {
  return request<LoginResponse>("/admin/auth/login", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function registerAdmin(body: RegisterAdminRequest) {
  return request<{ user: unknown }>("/admin/auth/register", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getDashboardStats(token: string) {
  return request<DashboardStats>("/admin/dashboard/stats", { token });
}

export function getUsers(
  token: string,
  search?: string,
  page = 1,
  limit = 20,
) {
  return request<UsersResponse>(
    `/admin/users${query({ search, page, limit })}`,
    { token },
  );
}

export function getUserDetail(token: string, id: number) {
  return request<UserDetail>(`/admin/users/${id}`, { token });
}

export function deleteUser(token: string, id: number) {
  return request<DeleteResponse>(`/admin/users/${id}`, {
    method: "DELETE",
    token,
  });
}

export function getWardrobeItems(
  token: string,
  search?: string,
  page = 1,
  limit = 20,
) {
  return request<WardrobeResponse>(
    `/admin/wardrobe${query({ search, page, limit })}`,
    { token },
  );
}

export function getWardrobeStats(token: string) {
  return request<WardrobeStats>("/admin/wardrobe/stats", { token });
}

export function deleteWardrobeItem(token: string, id: number) {
  return request<DeleteResponse>(`/admin/wardrobe/${id}`, {
    method: "DELETE",
    token,
  });
}

export function getEvents(
  token: string,
  search?: string,
  page = 1,
  limit = 20,
) {
  return request<EventsResponse>(
    `/admin/events${query({ search, page, limit })}`,
    { token },
  );
}

export function getEventStats(token: string) {
  return request<EventStats>("/admin/events/stats", { token });
}

export function deleteEvent(token: string, id: number) {
  return request<DeleteResponse>(`/admin/events/${id}`, {
    method: "DELETE",
    token,
  });
}

export function deleteAdminAccount(token: string) {
  return request<DeleteResponse>("/admin/account", {
    method: "DELETE",
    token,
  });
}

export function updateSettings(token: string, body: AdminSettings) {
  return request<unknown>("/admin/settings", {
    method: "PATCH",
    token,
    body: JSON.stringify(body),
  });
}
