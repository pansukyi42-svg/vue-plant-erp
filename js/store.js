window.ERPStore = (function () {
  const PREFIX = 'vue_erp_cloud_v1_';
  const _cache = {};
  const _meta = {};
  const isCloud = () => (window.ERPEnv && window.ERPEnv.APP_MODE === 'supabase');

  // Bidirectional mappers between JS camelCase and PostgreSQL snake_case
  const MAPPERS = {
    materials: {
      tbl: 'materials', pk: 'id',
      fromDb: (r) => ({ id: r.id, name: r.name, unit: r.unit, marketPrice: Number(r.market_price), conversion: Number(r.conversion), note: r.note || '' }),
      toDb: (x) => ({ id: x.id, name: x.name, unit: x.unit, market_price: x.marketPrice, conversion: x.conversion, note: x.note || '' })
    },
    mix_design: {
      tbl: 'mix_design', pk: 'grade',
      fromDb: (r) => ({ grade: r.grade, cementKg: Number(r.cement_kg), sandKg: Number(r.sand_kg), aggKg: Number(r.agg_kg), waterL: Number(r.water_l), admixtureL: Number(r.admixture_l), chemicalType: r.chemical_type, septSellingPrice: Number(r.sept_selling_price || 0) }),
      toDb: (x) => ({ grade: x.grade, cement_kg: x.cementKg, sand_kg: x.sandKg, agg_kg: x.aggKg, water_l: x.waterL, admixture_l: x.admixtureL, chemical_type: x.chemicalType, sept_selling_price: x.septSellingPrice || 0 })
    },
    stocks: {
      tbl: 'stocks', pk: 'id',
      fromDb: (r) => ({ id: r.id, name: r.name, balance: Number(r.balance), unit: r.unit, source: r.source || '' }),
      toDb: (x) => ({ id: x.id, name: x.name, balance: x.balance, unit: x.unit, source: x.source || '' })
    },
    stock_movements: {
      tbl: 'stock_movements', pk: 'id', order: { col: 'move_date', asc: false },
      fromDb: (r) => ({
        id: r.id, moveDate: r.move_date, materialId: r.material_id, moveType: r.move_type,
        qty: Number(r.qty), unit: r.unit, supplier: r.supplier || '', truckPlate: r.truck_plate || '',
        weighbridgeKg: r.weighbridge_kg !== null ? Number(r.weighbridge_kg) : null,
        measuredSud: r.measured_sud !== null ? Number(r.measured_sud) : null,
        refNo: r.ref_no || '', cctvRef: r.cctv_ref || '', note: r.note || ''
      }),
      toDb: (x) => ({
        id: x.id, move_date: x.moveDate, material_id: x.materialId, move_type: x.moveType,
        qty: x.qty, unit: x.unit, supplier: x.supplier || '', truck_plate: x.truckPlate || '',
        weighbridge_kg: x.weighbridgeKg || null, measured_sud: x.measuredSud || null,
        ref_no: x.refNo || '', cctv_ref: x.cctvRef || '', note: x.note || ''
      })
    },
    assets: {
      tbl: 'assets', pk: 'id', order: { col: 'id', asc: true },
      fromDb: (r) => ({ id: Number(r.id), name: r.name, qty: Number(r.qty), unit: r.unit, usedPrice: Number(r.used_price), salvagePct: Number(r.salvage_pct), usefulLifeYrs: Number(r.useful_life_yrs), costCenter: r.cost_center, include: r.include_mode }),
      toDb: (x) => ({ id: x.id, name: x.name, qty: x.qty, unit: x.unit, used_price: x.usedPrice, salvage_pct: x.salvagePct, useful_life_yrs: x.usefulLifeYrs, cost_center: x.costCenter, include_mode: x.include })
    },
    clients: {
      tbl: 'clients', pk: 'id', order: { col: 'id', asc: true },
      fromDb: (r) => ({ id: r.id, name: r.name, phone: r.phone || '', address: r.address || '', creditLimit: Number(r.credit_limit || 0) }),
      toDb: (x) => ({ id: x.id, name: x.name, phone: x.phone || '', address: x.address || '', credit_limit: x.creditLimit || 0 })
    },
    payment_rules: {
      tbl: 'payment_rules', pk: 'method', order: { col: 'method', asc: true },
      fromDb: (r) => ({ method: r.method, description: r.description, priceAdjPct: Number(r.price_adj_pct), upfrontPct: Number(r.upfront_pct), firstPayPct: Number(r.first_pay_pct), firstDays: Number(r.first_days), secondPayPct: Number(r.second_pay_pct), secondDays: r.second_days !== null ? Number(r.second_days) : null, summary: r.summary || '' }),
      toDb: (x) => ({ method: x.method, description: x.description, price_adj_pct: x.priceAdjPct, upfront_pct: x.upfrontPct, first_pay_pct: x.firstPayPct, first_days: x.firstDays, second_pay_pct: x.secondPayPct, second_days: x.secondDays, summary: x.summary || '' })
    },
    delivery_zones: {
      tbl: 'delivery_zones', pk: 'zone_id', order: { col: 'zone_id', asc: true },
      fromDb: (r) => ({ zoneId: r.zone_id, name: r.name, extraDieselL: Number(r.extra_diesel_l), truckCapacityM3: Number(r.truck_capacity_m3), note: r.note || '' }),
      toDb: (x) => ({ zone_id: x.zoneId, name: x.name, extra_diesel_l: x.extraDieselL, truck_capacity_m3: x.truckCapacityM3, note: x.note || '' })
    },
    orders: {
      tbl: 'orders', pk: 'order_no', order: { col: 'order_date', asc: false },
      fromDb: (r) => ({ orderNo: r.order_no, orderDate: r.order_date, clientId: r.client_id, grade: r.grade, qtyM3: Number(r.qty_m3), deliveryDate: r.delivery_date || '', location: r.location || '', zoneId: r.zone_id, usePump: !!r.use_pump, paymentMethod: r.payment_method, extraFee: Number(r.extra_fee || 0), note: r.note || '' }),
      toDb: (x) => ({ order_no: x.orderNo, order_date: x.orderDate, client_id: x.clientId, grade: x.grade, qty_m3: x.qtyM3, delivery_date: x.deliveryDate || null, location: x.location || '', zone_id: x.zoneId, use_pump: !!x.usePump, payment_method: x.paymentMethod, extra_fee: x.extraFee || 0, note: x.note || '' })
    },
    deliveries: {
      tbl: 'deliveries', pk: 'id', order: { col: 'dispatch_date', asc: false },
      fromDb: (r) => ({ id: r.id, orderNo: r.order_no, deliveredM3: Number(r.delivered_m3), status: r.status, truck: r.truck || '', doNo: r.do_no || '', dispatchDate: r.dispatch_date || '', tripCount: Number(r.trip_count || 1), standbyHrs: Number(r.standby_hrs || 0), cctvRef: r.cctv_ref || '', note: r.note || '' }),
      toDb: (x) => ({ id: x.id, order_no: x.orderNo, delivered_m3: x.deliveredM3, status: x.status, truck: x.truck || '', do_no: x.doNo || '', dispatch_date: x.dispatchDate || null, trip_count: x.tripCount || 1, standby_hrs: x.standbyHrs || 0, cctv_ref: x.cctvRef || '', note: x.note || '' })
    },
    payments: {
      tbl: 'payments', pk: 'id',
      fromDb: (r) => ({ id: r.id, orderNo: r.order_no, firstPaid: Number(r.first_paid), secondPaid: Number(r.second_paid), lastPayDate: r.last_pay_date || '', methodRef: r.method_ref || '', receiptPath: r.receipt_path || '', note: r.note || '' }),
      toDb: (x) => ({ id: x.id, order_no: x.orderNo, first_paid: x.firstPaid, second_paid: x.secondPaid, last_pay_date: x.lastPayDate || null, method_ref: x.methodRef || '', receipt_path: x.receiptPath || '', note: x.note || '' })
    },
    expenses: {
      tbl: 'expenses', pk: 'id', order: { col: 'exp_date', asc: false },
      fromDb: (r) => ({
        id: r.id, origNo: r.orig_no, date: r.exp_date, dateBlank: !!r.date_blank,
        description: r.description, qty: Number(r.qty), unitPrice: Number(r.unit_price), amount: Number(r.amount),
        remark: r.remark || '', category: r.category, costCenter: r.cost_center, nature: r.nature,
        assetRef: r.asset_ref || 'Plant / Site', status: r.status || 'pending',
        receiptPath: r.receipt_path || '', cctvRef: r.cctv_ref || '', rejectReason: r.reject_reason || '',
        submittedBy: r.submitted_by || null, approvedAt: r.approved_at || null
      }),
      toDb: (x) => ({
        id: x.id, orig_no: x.origNo || null, exp_date: x.date, date_blank: !!x.dateBlank,
        description: x.description, qty: x.qty, unit_price: x.unitPrice, amount: x.amount,
        remark: x.remark || '', category: x.category, cost_center: x.costCenter, nature: x.nature,
        asset_ref: x.assetRef || 'Plant / Site', status: x.status || 'pending',
        receipt_path: x.receiptPath || '', cctv_ref: x.cctvRef || '', reject_reason: x.rejectReason || ''
      })
    },
    diesel_log: {
      tbl: 'diesel_log', pk: 'id', order: { col: 'issue_date', asc: false },
      fromDb: (r) => ({
        id: r.id, issueDate: r.issue_date, assetRef: r.asset_ref, costCenter: r.cost_center,
        liters: Number(r.liters), unitPrice: Number(r.unit_price), totalCost: Number(r.total_cost || (r.liters * r.unit_price)),
        meterReading: r.meter_reading || '', issuedTo: r.issued_to || '', cctvRef: r.cctv_ref || '',
        status: r.status || 'pending', note: r.note || ''
      }),
      toDb: (x) => ({
        id: x.id, issue_date: x.issueDate, asset_ref: x.assetRef, cost_center: x.costCenter,
        liters: x.liters, unit_price: x.unitPrice, meter_reading: x.meterReading || '',
        issued_to: x.issuedTo || '', cctv_ref: x.cctvRef || '', status: x.status || 'pending', note: x.note || ''
      })
    },
    audit_log: {
      tbl: 'audit_log', pk: 'id', order: { col: 'ts', asc: false },
      fromDb: (r) => ({ id: r.id, timestamp: (r.ts || '').slice(0, 19), role: r.user_role || '-', action: r.action, table: r.table_name, detail: `${r.record_id || ''}` })
    }
  };

  function updateCacheBadge() {
    const el = document.getElementById('cacheStatus');
    if (!el) return;
    el.textContent = `${Object.keys(_cache).length} / ${window.ERPConfig.ALL_TABLES.length} loaded`;
    const modeEl = document.getElementById('modePill');
    if (modeEl) {
      modeEl.textContent = isCloud() ? 'CLOUD • Supabase' : 'DEMO • Local JSON';
      modeEl.className = 'mode-pill ' + (isCloud() ? 'cloud' : 'demo');
    }
  }

  async function fetchOne(name, forceRefresh) {
    if (!forceRefresh && _cache[name] !== undefined) return _cache[name];

    // CLOUD MODE (Supabase Postgres)
    if (isCloud()) {
      const sb = await window.ERPSupabase.getClient();
      if (name === 'settings') {
        const { data, error } = await sb.from('app_settings').select('value').eq('key', 'default').single();
        if (error) throw error;
        _cache.settings = data.value;
        _meta.settings = { source: 'supabase', loadedAt: new Date().toLocaleTimeString(), bytes: JSON.stringify(data.value).length };
        return _cache.settings;
      }
      const map = MAPPERS[name];
      if (!map) { _cache[name] = []; return []; }
      let q = sb.from(map.tbl).select('*');
      if (map.order) q = q.order(map.order.col, { ascending: map.order.asc });
      if (name === 'audit_log') q = q.limit(100);
      const { data, error } = await q;
      if (error) throw error;
      _cache[name] = (data || []).map(map.fromDb);
      _meta[name] = { source: 'supabase', loadedAt: new Date().toLocaleTimeString(), bytes: JSON.stringify(_cache[name]).length };
      return _cache[name];
    }

    // DEMO MODE (Local JSON + localStorage)
    try {
      const saved = localStorage.getItem(PREFIX + name);
      if (saved !== null) {
        _cache[name] = JSON.parse(saved);
        _meta[name] = { source: 'local', loadedAt: new Date().toLocaleTimeString(), bytes: saved.length };
        return _cache[name];
      }
    } catch (_) {}

    if (window.location.protocol === 'file:') {
      const err = new Error('Local file protocol blocks fetching JSON tables.');
      err.code = 'FILE_PROTOCOL';
      throw err;
    }

    const res = await fetch(`./data/${name}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Failed to load data/${name}.json (HTTP ${res.status})`);
    const text = await res.text();
    _cache[name] = JSON.parse(text);
    _meta[name] = { source: 'json', loadedAt: new Date().toLocaleTimeString(), bytes: text.length };
    return _cache[name];
  }

  async function ensureTables(names) {
    const missing = (names || []).filter((n) => _cache[n] === undefined);
    if (missing.length) {
      // Tolerate RLS-denied tables gracefully (e.g. if a view doesn't need them)
      await Promise.all(missing.map(async (n) => {
        try { await fetchOne(n); } catch (e) {
          if (isCloud() && e.code === '42501') { _cache[n] = []; } else { throw e; }
        }
      }));
      updateCacheBadge();
    }
  }

  function get(name) { return _cache[name]; }

  function appendLocalAudit(action, tableName, detail) {
    if (tableName === 'audit_log' || isCloud()) return;
    const role = (window.ERPApp && window.ERPApp.state.role) || 'admin';
    const entry = { id: 'AUD-' + Date.now().toString().slice(-6), timestamp: new Date().toISOString().slice(0, 19), role, action, table: tableName, detail };
    if (Array.isArray(_cache.audit_log)) {
      _cache.audit_log.unshift(entry);
      try { localStorage.setItem(PREFIX + 'audit_log', JSON.stringify(_cache.audit_log.slice(0, 200))); } catch (_) {}
    }
  }

  // Backward-compatible bulk set (used in demo mode; in cloud mode syncs diff cleanly)
  function set(name, data, auditAction, auditDetail) {
    _cache[name] = data;
    if (!isCloud()) {
      const s = JSON.stringify(data);
      try { localStorage.setItem(PREFIX + name, s); } catch (_) { window.ERPUtils.toast('Storage full — export JSON backup.', 'err'); }
      _meta[name] = { source: 'local', loadedAt: new Date().toLocaleTimeString(), bytes: s.length };
      if (auditAction) appendLocalAudit(auditAction, name, auditDetail || '');
    } else {
      // Fire-and-forget cloud upsert for settings/master inline edits
      syncCloudBulk(name, data).catch((err) => window.ERPUtils.toast('Sync error: ' + err.message, 'err'));
    }
    updateCacheBadge();
  }

  async function syncCloudBulk(name, data) {
    const sb = await window.ERPSupabase.getClient();
    if (name === 'settings') {
      const { error } = await sb.from('app_settings').upsert({ key: 'default', value: data, updated_at: new Date().toISOString() });
      if (error) throw error;
      return;
    }
    const map = MAPPERS[name];
    if (!map || !map.toDb || !Array.isArray(data)) return;
    const rows = data.map(map.toDb);
    const { error } = await sb.from(map.tbl).upsert(rows, { onConflict: map.pk });
    if (error) throw error;
  }

  // Explicit Cloud/Demo Record Helpers (preferred for transactions!)
  async function insertRecord(name, rec) {
    if (isCloud()) {
      const sb = await window.ERPSupabase.getClient();
      const map = MAPPERS[name];
      const payload = map.toDb(rec);
      const userId = window.ERPAuth && window.ERPAuth.getUserId();
      if (userId && (name === 'expenses')) payload.submitted_by = userId;
      if (userId && (name === 'orders' || name === 'clients' || name === 'stock_movements' || name === 'diesel_log')) payload.created_by = userId;
      const { error } = await sb.from(map.tbl).insert(payload);
      if (error) throw error;
      await fetchOne(name, true);
      if (name === 'stock_movements') await fetchOne('stocks', true); // Re-read trigger-updated balance!
    } else {
      const arr = [...(get(name) || [])];
      if (name === 'expenses' || name === 'stock_movements' || name === 'diesel_log') arr.unshift(rec);
      else arr.push(rec);
      set(name, arr, 'INSERT', `${name}: ${rec.id || rec.orderNo || ''}`);
      if (name === 'stock_movements') {
        const stocks = (get('stocks') || []).map((s) => {
          if (s.id !== rec.materialId) return s;
          const delta = rec.moveType === 'IN' ? Math.abs(rec.qty) : rec.moveType === 'OUT' ? -Math.abs(rec.qty) : rec.qty;
          return { ...s, balance: Number(s.balance) + Number(delta) };
        });
        set('stocks', stocks);
      }
    }
  }

  async function updateRecord(name, keyField, keyVal, patch) {
    if (isCloud()) {
      const sb = await window.ERPSupabase.getClient();
      const map = MAPPERS[name];
      const existing = (get(name) || []).find((x) => x[keyField] === keyVal) || {};
      const merged = { ...existing, ...patch };
      const payload = map.toDb(merged);
      if (name === 'expenses' && (patch.status === 'approved' || patch.status === 'rejected')) {
        payload.approved_by = window.ERPAuth.getUserId();
        payload.approved_at = new Date().toISOString();
      }
      const dbKey = map.pk;
      const { error } = await sb.from(map.tbl).update(payload).eq(dbKey, keyVal);
      if (error) throw error;
      await fetchOne(name, true);
    } else {
      const arr = (get(name) || []).map((x) => x[keyField] === keyVal ? { ...x, ...patch } : x);
      set(name, arr, 'UPDATE', `${name}: ${keyVal}`);
    }
  }

  async function deleteRecord(name, keyField, keyVal) {
    if (isCloud()) {
      const sb = await window.ERPSupabase.getClient();
      const map = MAPPERS[name];
      const { error } = await sb.from(map.tbl).delete().eq(map.pk, keyVal);
      if (error) throw error;
      await fetchOne(name, true);
    } else {
      set(name, (get(name) || []).filter((x) => x[keyField] !== keyVal), 'DELETE', `${name}: ${keyVal}`);
    }
  }

  // Private Supabase Storage Receipt Upload & Signed URL
  async function uploadReceipt(file) {
    const env = window.ERPEnv || {};
    const maxBytes = (env.MAX_RECEIPT_MB || 10) * 1024 * 1024;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) throw new Error('JPG, PNG, WebP သို့မဟုတ် PDF ဖိုင်များသာ တင်ခွင့်ရှိပါသည်။');
    if (file.size > maxBytes) throw new Error(`ဖိုင်အရွယ်အစား ${env.MAX_RECEIPT_MB || 10} MB ထက် မကျော်ရပါ။`);

    if (isCloud()) {
      const sb = await window.ERPSupabase.getClient();
      const uid = window.ERPAuth.getUserId();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${uid}/${Date.now()}-${safeName}`;
      const { data, error } = await sb.storage.from(env.RECEIPT_BUCKET || 'receipts').upload(path, file, { cacheControl: '3600', upsert: false });
      if (error) throw error;
      return data.path;
    }

    // Demo mode: store compact Data URL preview for images under 1.5MB
    if (file.size > 1.5 * 1024 * 1024) throw new Error('Demo mode တွင် 1.5 MB အောက် ဓာတ်ပုံသာ သိမ်းနိုင်ပါသည်။');
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('File read failed'));
      reader.readAsDataURL(file);
    });
  }

  async function getReceiptUrl(path) {
    if (!path) return '';
    if (path.startsWith('data:')) return path;
    if (isCloud()) {
      const sb = await window.ERPSupabase.getClient();
      const env = window.ERPEnv || {};
      const { data, error } = await sb.storage.from(env.RECEIPT_BUCKET || 'receipts').createSignedUrl(path, 300);
      if (error) throw error;
      return data.signedUrl;
    }
    return path;
  }

  async function resetTable(name) {
    if (isCloud()) { await fetchOne(name, true); return; }
    localStorage.removeItem(PREFIX + name);
    delete _cache[name]; delete _meta[name];
    await fetchOne(name); updateCacheBadge();
  }

  async function resetAll() {
    if (isCloud()) {
      Object.keys(_cache).forEach((k) => delete _cache[k]);
      updateCacheBadge(); return;
    }
    window.ERPConfig.ALL_TABLES.forEach((n) => {
      localStorage.removeItem(PREFIX + n);
      delete _cache[n]; delete _meta[n];
    });
    updateCacheBadge();
  }

  function getTableMeta(name) {
    if (_meta[name]) return { loaded: true, ..._meta[name], count: Array.isArray(_cache[name]) ? _cache[name].length : 1 };
    return { loaded: false, source: isCloud() ? 'supabase' : 'json', loadedAt: '-', bytes: 0, count: '-' };
  }

  return {
    isCloud, ensureTables, get, set,
    insertRecord, updateRecord, deleteRecord,
    uploadReceipt, getReceiptUrl,
    resetTable, resetAll, getTableMeta, updateCacheBadge
  };
})();
