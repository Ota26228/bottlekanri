import type {
  StaffAuthResponse,
  AuthResponse,
  Customer,
  Bottle,
  Drink,
  PendingBottleItem,
  RegisterBottleInput,
  UpdateBottleInput,
} from "./types";

export type MyBottleItem = {
  id: number;
  shop_name: string;
  drink_name: string | null;
  remaining_percent: number;
  status: string;
  kept_at: string | null;
  expires_at: string | null;
  last_extended_at: string | null;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? "エラーが発生しました");
  }
  return res.json();
}

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

// ─── ショップ・お酒 ────────────────────────────────────────

export function listShops() {
  return request<import("./types").Shop[]>("/v1/shops");
}

export type NearbyShop = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  distance_km: number;
};

export function listNearbyShops(lat: number, lng: number) {
  return request<NearbyShop[]>(`/v1/shops/nearby?lat=${lat}&lng=${lng}`);
}

export function updateShopLocation(token: string, latitude: number, longitude: number) {
  return request<import("./types").Shop>("/v1/staff/shop/location", {
    method: "PATCH",
    headers: authHeader(token),
    body: JSON.stringify({ latitude, longitude }),
  });
}

export function listShopDrinks(shopId: number) {
  return request<Drink[]>(`/v1/shops/${shopId}/drinks`);
}

export function addDrink(token: string, name: string) {
  return request<Drink>("/v1/staff/drinks", {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({ name }),
  });
}

export function deleteDrink(token: string, id: number) {
  return fetch(`${API_URL}/v1/staff/drinks/${id}`, {
    method: "DELETE",
    headers: authHeader(token),
  });
}

// ─── スタッフ認証 ──────────────────────────────────────────

export function staffUpdateEmail(token: string, email: string) {
  return request<{ email: string }>("/v1/staff/email", {
    method: "PATCH",
    headers: authHeader(token),
    body: JSON.stringify({ email }),
  });
}

export function staffPasskeyStatus(token: string) {
  return request<{ registered: boolean; email: string | null }>("/v1/staff/passkey/status", {
    headers: authHeader(token),
  });
}

export function staffPasskeyRegStart(token: string) {
  return request<{ uuid: string; challenge_json: string }>("/v1/staff/passkey/register/start", {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({}),
  });
}

export function staffPasskeyRegFinish(token: string, sessionKey: string, credential: unknown) {
  return request<StaffAuthResponse>("/v1/staff/passkey/register/finish", {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({ session_key: sessionKey, credential }),
  });
}

export function staffPasskeyLoginStart() {
  return request<{ session_id: string; challenge_json: string }>("/v1/staff/passkey/login/start", {
    method: "POST",
  });
}

export function staffPasskeyLoginFinish(sessionId: string, credential: unknown) {
  return request<StaffAuthResponse>("/v1/staff/passkey/login/finish", {
    method: "POST",
    body: JSON.stringify({ session_id: sessionId, credential }),
  });
}

export function staffSendMagicLink(email: string) {
  return fetch(`${API_URL}/v1/staff/magic-link/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

export function staffVerifyMagicLink(token: string) {
  return request<StaffAuthResponse>("/v1/staff/magic-link/verify", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export function staffPasskeyAvailable() {
  return request<{ available: boolean }>("/v1/staff/passkey/available");
}

export function staffLogin(pin: string, shopName?: string, shopId?: number) {
  return request<StaffAuthResponse>("/v1/staff/login", {
    method: "POST",
    body: JSON.stringify({ pin, shop_name: shopName, shop_id: shopId }),
  });
}

export function staffLogout(token: string) {
  return fetch(`${API_URL}/v1/staff/logout`, {
    method: "POST",
    headers: authHeader(token),
  });
}

// ─── ボトル管理 ────────────────────────────────────────────

export function getShopBottles(token: string) {
  return request<Bottle[]>("/v1/staff/bottles", {
    headers: authHeader(token),
  });
}

export function registerBottle(token: string, data: RegisterBottleInput) {
  return request<Bottle>("/v1/staff/bottles", {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify(data),
  });
}

export function updateBottle(token: string, id: number, data: UpdateBottleInput) {
  return request<Bottle>(`/v1/staff/bottles/${id}`, {
    method: "PATCH",
    headers: authHeader(token),
    body: JSON.stringify(data),
  });
}

export function deleteBottle(token: string, id: number) {
  return fetch(`${API_URL}/v1/staff/bottles/${id}`, {
    method: "DELETE",
    headers: authHeader(token),
  });
}

export function getPendingBottles(token: string) {
  return request<PendingBottleItem[]>("/v1/staff/bottles/pending", {
    headers: authHeader(token),
  });
}

export function approveBottle(
  token: string,
  id: number,
  data: { drink_name: string; remaining_percent: number; expires_days?: number }
) {
  return request<Bottle>(`/v1/staff/bottles/${id}/approve`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify(data),
  });
}

export function requestBottleKeep(token: string, data: { shop_id: number }) {
  return fetch(`${API_URL}/v1/customer/bottles/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeader(token) },
    body: JSON.stringify(data),
  });
}

export type AnalyzeImageResponse = {
  name: string | null;
  remaining_percent: number | null;
};

export function analyzeBottleImage(token: string, image: string, mediaType: string) {
  return request<AnalyzeImageResponse>("/v1/staff/bottles/analyze-image", {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({ image, media_type: mediaType }),
  });
}

// ─── 顧客認証 ──────────────────────────────────────────────

export function sendMagicLink(email: string) {
  return fetch(`${API_URL}/v1/auth/magic-link/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

export function verifyMagicLink(token: string) {
  return request<AuthResponse>("/v1/auth/magic-link/verify", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export function getMe(token: string) {
  return request<Customer>("/v1/auth/me", {
    headers: authHeader(token),
  });
}

export function getPasskeyStatus(token: string) {
  return request<{ registered: boolean }>("/v1/auth/passkey/status", {
    headers: authHeader(token),
  });
}

export function customerLogout(token: string) {
  return fetch(`${API_URL}/v1/auth/logout`, {
    method: "POST",
    headers: authHeader(token),
  });
}

export function updateProfile(
  token: string,
  data: { display_name?: string; email?: string }
) {
  return request<Customer>("/v1/auth/profile", {
    method: "PATCH",
    headers: authHeader(token),
    body: JSON.stringify(data),
  });
}

// ─── 顧客ボトル ────────────────────────────────────────────

export function getMyBottles(token: string) {
  return request<MyBottleItem[]>("/v1/customer/bottles", {
    headers: authHeader(token),
  });
}

// ─── パスキー ──────────────────────────────────────────────

export async function passkeyRegStart(email?: string, displayName?: string) {
  return request<{ uuid: string; challenge_json: string }>(
    "/v1/auth/passkey/register/start",
    {
      method: "POST",
      body: JSON.stringify({ email, display_name: displayName }),
    }
  );
}

export async function passkeyRegFinish(uuid: string, credential: unknown) {
  return request<AuthResponse>("/v1/auth/passkey/register/finish", {
    method: "POST",
    body: JSON.stringify({ uuid, credential }),
  });
}

export async function passkeyLoginStart() {
  return request<{ session_id: string; challenge_json: string }>(
    "/v1/auth/passkey/login/start",
    { method: "POST" }
  );
}

export async function passkeyLoginFinish(sessionId: string, credential: unknown) {
  return request<AuthResponse>("/v1/auth/passkey/login/finish", {
    method: "POST",
    body: JSON.stringify({ session_id: sessionId, credential }),
  });
}

