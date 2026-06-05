export type Shop = {
  id: number;
  name: string;
};

export type Drink = {
  id: number;
  shop_id: number;
  name: string;
};

export type Bottle = {
  id: number;
  shop_id: number;
  customer_id: number | null;
  guest_name: string | null;
  drink_name: string | null;
  remaining_percent: number;
  status: string;
  kept_at: string | null;
  expires_at: string | null;
  last_extended_at: string | null;
  email: string | null;
};

export type PendingBottleItem = {
  id: number;
  drink_name: string | null;
  remaining_percent: number;
  display_name: string | null;
  requested_at: string | null;
};

export type Customer = {
  id: number;
  uuid: string;
  email: string | null;
  display_name: string | null;
};

export type StaffAuthResponse = {
  token: string;
  shop: Shop;
};

export type AuthResponse = {
  token: string;
  customer: Customer;
};

export type RegisterBottleInput = {
  guest_name: string;
  drink_name: string;
  expires_days?: number;
  email?: string;
  remaining_percent?: number;
};

export type UpdateBottleInput = {
  remaining_percent?: number;
  drink_name?: string;
  expires_at?: string;
};
