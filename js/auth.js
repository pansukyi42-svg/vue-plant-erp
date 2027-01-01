window.ERPAuth = (function () {
  let _user = null;
  let _profile = null;

  function getUserId() { return _user ? _user.id : null; }
  function getProfile() { return _profile; }
  function isApprover() {
    const r = window.ERPApp && window.ERPApp.state.role;
    return r === 'admin' || r === 'auditor';
  }

  async function restoreSession() {
    if (!window.ERPStore.isCloud()) return null;
    const sb = await window.ERPSupabase.getClient();
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return null;
    _user = session.user;
    const { data: prof, error } = await sb.from('user_profiles').select('*').eq('id', _user.id).single();
    if (error) return null;
    _profile = prof;
    return _profile;
  }

  async function signIn(email, password) {
    const sb = await window.ERPSupabase.getClient();
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    _user = data.user;
    const { data: prof, error: pErr } = await sb.from('user_profiles').select('*').eq('id', _user.id).single();
    if (pErr) throw pErr;
    _profile = prof;
    return _profile;
  }

  async function signOut() {
    if (window.ERPStore.isCloud()) {
      const sb = await window.ERPSupabase.getClient();
      await sb.auth.signOut();
    }
    _user = null; _profile = null;
    window.ERPStore.resetAll();
  }

  function renderLoginScreen(onSuccess, message) {
    const root = document.getElementById('appContent');
    document.getElementById('sidebar').style.display = 'none';
    document.querySelector('.topbar').style.display = 'none';
    root.innerHTML = `
      <div class="login-wrap">
        <div class="login-card">
          <div style="margin-bottom:16px">
            <h2 style="font-size:20px;color:#182538">VUE Batching Plant ERP</h2>
            <div style="font-size:12.5px;color:#64748b;margin-top:2px">Cloud Login (Supabase Auth + Role Security)</div>
          </div>
          ${message ? `<div class="notice notice-warn">${window.ERPUtils.esc(message)}</div>` : ''}
          <div class="form-field" style="margin-bottom:12px"><label>Email</label><input class="input" type="email" id="loginEmail" placeholder="name@company.com" /></div>
          <div class="form-field" style="margin-bottom:16px"><label>Password</label><input class="input" type="password" id="loginPass" placeholder="••••••••" /></div>
          <div id="loginErr" class="notice notice-danger" style="display:none"></div>
          <button class="btn btn-primary" id="btnLogin" style="width:100%;justify-content:center;padding:10px">Sign In</button>
          <div style="font-size:11.5px;color:#64748b;margin-top:14px">အကောင့်အသစ်များကို Admin က <code>user_profiles</code> တွင် Role သတ်မှတ်ပြီး Activate လုပ်ပေးမှသာ ဝင်သုံးနိုင်ပါမည်။</div>
        </div>
      </div>
    `;
    const go = async () => {
      const errBox = document.getElementById('loginErr');
      errBox.style.display = 'none';
      const btn = document.getElementById('btnLogin');
      btn.disabled = true; btn.textContent = 'Signing in...';
      try {
        const prof = await signIn(document.getElementById('loginEmail').value.trim(), document.getElementById('loginPass').value);
        if (!prof || !prof.is_active || prof.role === 'pending') {
          await signOut();
          errBox.textContent = 'သင့်အကောင့်ကို Admin က Activate မလုပ်ရသေးပါ။';
          errBox.style.display = 'block';
          btn.disabled = false; btn.textContent = 'Sign In';
          return;
        }
        document.getElementById('sidebar').style.display = '';
        document.querySelector('.topbar').style.display = '';
        onSuccess(prof);
      } catch (e) {
        errBox.textContent = e.message || 'Login failed';
        errBox.style.display = 'block';
        btn.disabled = false; btn.textContent = 'Sign In';
      }
    };
    document.getElementById('btnLogin').addEventListener('click', go);
    document.getElementById('loginPass').addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  }

  return { getUserId, getProfile, isApprover, restoreSession, signIn, signOut, renderLoginScreen };
})();
