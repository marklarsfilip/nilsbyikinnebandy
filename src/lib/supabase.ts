import { createClient } from "@supabase/supabase-js";

// These public client settings can be overridden at build time, but the site
// remains connected when Cloudflare's runtime variables are not build inputs.
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)
  || "https://etnyjigkzaioyuctvwsu.supabase.co";
const supabaseKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)
  || "sb_publishable_llR368JGNKrNKw38Q0xr8A_AEARVErs";

export const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    })
  : null;

export type MerchProductRow = {
  id: string;
  name: string;
  description: string;
  price_sek: number;
  stock: number;
  stock_by_size: Record<string, number>;
  sizes: string[];
  image_paths: string[];
  active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type MerchOrderLine = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  size: string | null;
};

export type MerchOrderRow = {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  items: MerchOrderLine[];
  total_sek: number;
  payment_status: "pending" | "approved" | "rejected";
  payment_approved_by: string | null;
  payment_confirmation_source: "manual" | "swish_api" | null;
  payment_approved_at: string | null;
  customer_marked_paid_at: string | null;
  order_status: "new" | "processing" | "fulfilled" | "cancelled";
  created_at: string;
};
