import { createClient } from '@supabase/supabase-js';

// La URL y la llave "publishable" son públicas por diseño (van en el navegador).
// La seguridad la ponen las reglas de la base de datos (RLS): cualquiera puede
// ver el catálogo, pero solo la cuenta del administrador puede modificarlo.
const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://cazaawgekamngsyidbbi.supabase.co';
const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_G5GIe72BjAAKMEpUQ8EReQ_cKJ1sZlb';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
