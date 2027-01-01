window.ERPApp = (function () {
  const state = {
    role: localStorage.getItem('vue_erp_cloud_role') || 'admin',
    page: 'dashboard',
    printOrderNo: null
  };

  function getRoleCfg() {
    return window.ERPConfig.ROLES[state.role] || window.ERPConfig.ROLES.admin;
  }

  function renderNav() {
    const nav = document.getElementById('sidebarNav');
    const allowed = getRoleCfg().pages;
    const exps = window.ERPStore.get('expenses') || [];
    const pendingExp = exps.filter((x) => (x.status || 'approved') === 'pending').length;
    let html = '';
    window.ERPConfig.NAV_GROUPS.forEach((grp) => {
      const items = grp.items.filter((it) => allowed.includes(it.id));
      if (!items.length) return;
      html += `<div class="nav-group-label">${grp.label}</div>`;
      items.forEach((it) => {
        const badge = (it.id === 'expenses' && pendingExp > 0 && (state.role === 'admin' || state.role === 'auditor'))
          ? `<span class="nav-badge">${pendingExp}</span>` : '';
        html += `<button class="nav-item ${state.page === it.id ? 'active' : ''}" data-nav="${it.id}">
          <span class="nav-icon">${it.icon}</span><span>${it.label}</span>${badge}
        </button>`;
      });
    });
    nav.innerHTML = html;
    nav.querySelectorAll('[data-nav]').forEach((b) => {
      b.addEventListener('click', () => {
        navigate(b.dataset.nav);
        document.getElementById('sidebar').classList.remove('open');
      });
    });
  }

  function getPageTitle(id) {
    for (const grp of window.ERPConfig.NAV_GROUPS) {
      const hit = grp.items.find((x) => x.id === id);
      if (hit) return hit.label;
    }
    return 'VUE Batching Plant ERP';
  }

  async function navigate(pageId) {
    const allowed = getRoleCfg().pages;
    const target = allowed.includes(pageId) ? pageId : getRoleCfg().defaultPage;
    state.page = target;
    window.location.hash = '#' + target;
    document.getElementById('pageTitle').textContent = getPageTitle(target);
    renderNav();

    const container = document.getElementById('appContent');
    const needed = window.ERPConfig.PAGE_TABLES[target] || [];
    container.innerHTML = `<div class="loading-state">Loading ${needed.length} table(s)...</div>`;

    try {
      await window.ERPStore.ensureTables(needed);
      renderNav(); // refresh pending badge count
      const pageMod = window['ERPPage_' + target];
      if (pageMod && typeof pageMod.render === 'function') pageMod.render(container);
      else container.innerHTML = `<div class="notice notice-danger">Page module not found: ${target}</div>`;
    } catch (err) {
      if (err && err.code === 'FILE_PROTOCOL') {
        container.innerHTML = `<div class="card"><div class="card-header"><div class="card-title">Local Server ဖြင့် ဖွင့်ရန် လိုအပ်ပါသည်</div></div>
          <div class="card-body"><div class="notice notice-warn"><code>index.html</code> ကို တိုက်ရိုက် ၂ ချက်နှိပ်ဖွင့်လျှင် <code>file://</code> CORS ကြောင့် JSON မဖတ်နိုင်ပါ။</div>
          <ol style="padding-left:20px;line-height:1.9"><li>Windows: <code>start_server.bat</code> ကို Double-Click နှိပ်ပါ။</li><li>macOS/Linux: <code>bash start_server.sh</code> run ပါ။</li></ol></div></div>`;
      } else {
        container.innerHTML = `<div class="notice notice-danger">Error: ${window.ERPUtils.esc(err.message || err)}</div>`;
      }
    }
  }

  function applyProfile(prof) {
    state.role = prof.role;
    const roleSel = document.getElementById('roleSelect');
    const userLbl = document.getElementById('cloudUserLbl');
    const logoutBtn = document.getElementById('btnLogout');
    if (roleSel) roleSel.style.display = 'none';
    if (userLbl) { userLbl.textContent = `${prof.full_name || prof.email} (${getRoleCfg().label})`; userLbl.style.display = 'inline-flex'; }
    if (logoutBtn) logoutBtn.style.display = 'inline-flex';
    navigate(getRoleCfg().defaultPage);
  }

  async function init() {
    window.ERPStore.updateCacheBadge();
    const roleSel = document.getElementById('roleSelect');
    const logoutBtn = document.getElementById('btnLogout');

    document.getElementById('menuToggle').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
    });
    document.getElementById('btnResetCache').addEventListener('click', async () => {
      const msg = window.ERPStore.isCloud()
        ? 'Cloud database မှ data အသစ်များ ပြန်ဆွဲ (Refresh) မလား?'
        : 'Local ပြင်ဆင်ချက်များဖျက်ပြီး မူရင်း data/*.json ဖိုင်များသို့ ပြန်ပြောင်းမလား?';
      if (!confirm(msg)) return;
      await window.ERPStore.resetAll();
      window.ERPUtils.toast('Refreshed!', 'ok');
      navigate(state.page);
    });
    logoutBtn.addEventListener('click', async () => {
      await window.ERPAuth.signOut();
      window.ERPAuth.renderLoginScreen(applyProfile);
    });

    if (window.ERPStore.isCloud()) {
      try {
        const prof = await window.ERPAuth.restoreSession();
        if (prof && prof.is_active && prof.role !== 'pending') applyProfile(prof);
        else window.ERPAuth.renderLoginScreen(applyProfile);
      } catch (e) {
        window.ERPAuth.renderLoginScreen(applyProfile, e.message);
      }
      return;
    }

    // Demo mode role switcher
    roleSel.value = state.role;
    roleSel.addEventListener('change', () => {
      state.role = roleSel.value;
      localStorage.setItem('vue_erp_cloud_role', state.role);
      window.ERPUtils.toast(`Switched role: ${getRoleCfg().label}`, 'ok');
      navigate(getRoleCfg().defaultPage);
    });
    window.addEventListener('hashchange', () => {
      const h = (window.location.hash || '').replace('#', '');
      if (h && h !== state.page) navigate(h);
    });
    const initial = (window.location.hash || '').replace('#', '') || getRoleCfg().defaultPage;
    navigate(initial);
  }

  document.addEventListener('DOMContentLoaded', init);
  return { state, navigate };
})();
