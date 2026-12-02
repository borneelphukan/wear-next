export type AdminRole = "CEO" | "PROJECT_MANAGER" | "SALES" | "HR";

export interface AdminUser {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  role: AdminRole;
  darkMode: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterAdminRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface LoginResponse {
  user: AdminUser;
  accessToken: string;
}

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  useCelsius: boolean;
  darkMode: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    wardrobes: number;
    calendarEvents: number;
    devices: number;
  };
}

export interface UserDetail extends User {
  wardrobes: WardrobeItem[];
  calendarEvents: CalendarEvent[];
  devices: Device[];
}

export interface WardrobeItem {
  id: number;
  userId: number;
  apparel_name: string;
  photo: string | null;
  type: string;
  material: string;
  color: string;
  season: string;
  event: string;
  date_added: string;
  user?: UserSummary;
}

export interface CalendarEvent {
  id: number;
  userId: number;
  title: string;
  type: string;
  time: string | null;
  from: string | null;
  to: string | null;
  dateKey: string;
  createdAt: string;
  updatedAt: string;
  user?: UserSummary;
}

export interface UserSummary {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
}

export interface Device {
  id: number;
  userId: number;
  name: string;
  macAddress: string;
  batteryLevel: number | null;
  firmwareVersion: string;
  pairedAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalUsers: number;
  totalWardrobeItems: number;
  totalEvents: number;
  recentUsers: User[];
  recentItems: WardrobeItem[];
  recentEvents: CalendarEvent[];
}

export interface PaginatedResponse<T> {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface UsersResponse extends PaginatedResponse<User> {
  users: User[];
}

export interface WardrobeResponse extends PaginatedResponse<WardrobeItem> {
  items: WardrobeItem[];
}

export interface EventsResponse extends PaginatedResponse<CalendarEvent> {
  events: CalendarEvent[];
}

/**
 * Prisma `groupBy` can surface `_count` as either a number or `{ _all }`
 * depending on how the query is written, so accept both shapes.
 */
export type Count = number | { _all: number };

export interface WardrobeStats {
  totalItems: number;
  byType: { type: string; _count: Count }[];
  byMaterial: { material: string; _count: Count }[];
  byColor: { color: string; _count: Count }[];
  bySeason: { season: string; _count: Count }[];
}

export interface EventStats {
  totalEvents: number;
  uniqueUsers: number;
  byType: { type: string; _count: Count }[];
}

export interface AdminSettings {
  darkMode?: boolean;
  role?: AdminRole;
}

export interface DeleteResponse {
  success: boolean;
  message: string;
}
