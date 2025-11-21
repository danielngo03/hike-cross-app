import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://vdqjyckfxkplxipybvkf.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZkcWp5Y2tmeGtwbHhpcHlidmtmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA3ODM0MzgsImV4cCI6MjA3NjM1OTQzOH0.-AX17l2mVUkTkfJG3g-x-KhNWKfGEF9gHYMCTSdHXvo';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: false,
  },
});

export default supabase;