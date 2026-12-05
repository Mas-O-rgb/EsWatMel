import { createClient } from "@supabase/supabase-js";

// Mengambil URL dan Anon/Publishable Key dari variabel lingkungan .env.local
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl) {
  throw new Error(
    "NEXT_PUBLIC_SUPABASE_URL belum diatur di .env.local. Tambahkan lalu restart server Next.js."
  );
}

if (!supabaseAnonKey) {
  throw new Error(
    "NEXT_PUBLIC_SUPABASE_ANON_KEY belum diatur di .env.local. Tambahkan lalu restart server Next.js."
  );
}

// Mengekspor satu instance client Supabase untuk digunakan di seluruh aplikasi
export const supabase = createClient(supabaseUrl, supabaseAnonKey);