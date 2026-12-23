// Mortgage Free Movement — mortgagesmoke.com public configuration.
// The publishable key is browser-safe by design; lead capture runs through
// the Supabase `join-lead` Edge Function, which holds all secrets server-side.
// NEVER put a service-role/secret key or a Brevo API key in this repo.
window.MFM_CONFIG = {
  SUPABASE_URL: "https://myanlehtftniumeemlhr.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_j8B1tHtioL7o3Xrv3AYsdw_KFp3y8Qb",
  LEAD_FUNCTION: "join-lead",
  SOURCE: "mortgagesmoke"
};
