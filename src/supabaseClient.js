import { createClient } from "@supabase/supabase-js";

// 1. Paste your Supabase Project URL below (found in Supabase Dashboard -> Project Settings -> API)
//    Example: "https://your-project-id.supabase.co"
const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || "sb_publishable_1CUjEJZDIcPhG7mB3a8GAg_qv9GvIgU";

// 2. Paste your Supabase Public / Publishable (anon) Key below
const SUPABASE_PUBLIC_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || "sb_publishable_1CUjEJZDIcPhG7mB3a8GAg_qv9GvIgU";

export const isSupabaseConfigured =
  /^https?:\/\/.+/i.test(SUPABASE_URL.trim()) &&
  SUPABASE_PUBLIC_KEY.trim().length > 0 &&
  !SUPABASE_PUBLIC_KEY.includes("your-supabase-");

// Single shared Supabase client (remains null until SUPABASE_URL is a valid https://... URL)
export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL.trim(), SUPABASE_PUBLIC_KEY.trim())
  : null;
