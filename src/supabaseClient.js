import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";

const SUPABASE_PUBLIC_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured =
  /^https?:\/\/.+/i.test(SUPABASE_URL.trim()) &&
  SUPABASE_PUBLIC_KEY.trim().length > 0 &&
  !SUPABASE_PUBLIC_KEY.includes("your-supabase-");

// Single shared Supabase client (remains null until SUPABASE_URL is a valid https://... URL)
export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL.trim(), SUPABASE_PUBLIC_KEY.trim())
  : null;
