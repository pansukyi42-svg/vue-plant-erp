window.ERPSupabase = (function () {
  let _client = null;

  async function getClient() {
    if (_client) return _client;
    const env = window.ERPEnv || {};
    if (env.APP_MODE !== 'supabase') return null;
    if (!env.SUPABASE_URL || env.SUPABASE_URL.includes('YOUR_PROJECT_REF') ||
        !env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY.includes('YOUR_KEY_HERE')) {
      const e = new Error('Supabase URL သို့မဟုတ် Publishable Key ကို js/env.js ထဲတွင် မဖြည့်ရသေးပါ။');
      e.code = 'ENV_NOT_SET';
      throw e;
    }
    const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm');
    _client = mod.createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    return _client;
  }

  return { getClient };
})();
