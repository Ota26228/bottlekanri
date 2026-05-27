const TOKEN_KEY = "staff_token";
const SHOP_KEY  = "staff_shop";

export function saveStaffSession(token: string, shop: { id: number; name: string }) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(SHOP_KEY, JSON.stringify(shop));
}

export function getStaffToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStaffShop(): { id: number; name: string } | null {
  const raw = localStorage.getItem(SHOP_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function clearStaffSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(SHOP_KEY);
}

// ─── 顧客セッション ────────────────────────────────────────

const CUSTOMER_TOKEN_KEY = "customer_token";
const CUSTOMER_KEY       = "customer_data";

export function saveCustomerSession(
  token: string,
  customer: { id: number; uuid: string; email: string | null; display_name: string | null }
) {
  localStorage.setItem(CUSTOMER_TOKEN_KEY, token);
  localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customer));
}

export function getCustomerToken(): string | null {
  return localStorage.getItem(CUSTOMER_TOKEN_KEY);
}

export function getCustomerData(): { id: number; uuid: string; email: string | null; display_name: string | null } | null {
  const raw = localStorage.getItem(CUSTOMER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function clearCustomerSession() {
  localStorage.removeItem(CUSTOMER_TOKEN_KEY);
  localStorage.removeItem(CUSTOMER_KEY);
}
