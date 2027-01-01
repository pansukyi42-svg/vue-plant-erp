// =====================================================================
// VUE Batching Plant Mini-ERP — Environment Configuration
// ---------------------------------------------------------------------
// APP_MODE:
//   'demo'     -> Uses local /data/*.json + localStorage (no internet needed)
//   'supabase' -> Connects to live Supabase PostgreSQL + Auth + Storage
//
// SECURITY NOTE (Supabase 2026):
//   Use ONLY your Publishable Key (sb_publishable_xxx) here.
//   NEVER paste a Secret Key (sb_secret_xxx) or service_role key into frontend JS!
// =====================================================================
window.ERPEnv = {
  APP_MODE: 'supabase',
  SUPABASE_URL: 'https://ussjbhlgckvgftunrwfu.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_CjpuhjXXexci7BqlBfjEqA_vVkUEjj-',
  RECEIPT_BUCKET: 'receipts',
  MAX_RECEIPT_MB: 10,
  // Optional: base URL of your local/tunnel NVR snapshot viewer (leave empty if using text camera refs)
  CCTV_VIEWER_URL: ''
};
