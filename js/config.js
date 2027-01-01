window.ERPConfig = {
  ALL_TABLES: [
    'materials', 'mix_design', 'stocks', 'stock_movements', 'assets',
    'expenses', 'diesel_log', 'clients', 'orders', 'deliveries',
    'payments', 'payment_rules', 'delivery_zones', 'settings', 'audit_log'
  ],

  ROLES: {
    admin: {
      label: 'Admin / BOD',
      defaultPage: 'dashboard',
      pages: ['dashboard', 'orders', 'deliveries', 'payments', 'expenses', 'fuel', 'stock', 'masters', 'print']
    },
    auditor: {
      label: 'Internal Auditor',
      defaultPage: 'expenses',
      pages: ['dashboard', 'orders', 'deliveries', 'payments', 'expenses', 'fuel', 'stock', 'masters', 'print']
    },
    expense_clerk: {
      label: 'Expense Clerk',
      defaultPage: 'expenses',
      pages: ['expenses', 'fuel']
    },
    sales: {
      label: 'Sales / Order Staff',
      defaultPage: 'orders',
      pages: ['orders', 'payments', 'stock', 'print']
    },
    plant: {
      label: 'Plant / Dispatch Staff',
      defaultPage: 'stock',
      pages: ['stock', 'deliveries', 'fuel', 'print']
    }
  },

  NAV_GROUPS: [
    { label: 'Overview', items: [{ id: 'dashboard', icon: '📊', label: 'Dashboard & Costing' }] },
    {
      label: 'Operations',
      items: [
        { id: 'orders', icon: '🧾', label: 'Order Table' },
        { id: 'deliveries', icon: '🚚', label: 'Deliveries / DO' },
        { id: 'stock', icon: '🧱', label: 'Stock & Weighbridge' },
        { id: 'fuel', icon: '⛽', label: 'Diesel Issue Log' },
        { id: 'print', icon: '🖨️', label: 'Print Invoice / DO' }
      ]
    },
    {
      label: 'Finance & Audit',
      items: [
        { id: 'payments', icon: '💰', label: 'Payments & Alerts' },
        { id: 'expenses', icon: '🛠️', label: 'Expenses & Approval' }
      ]
    },
    { label: 'Setup', items: [{ id: 'masters', icon: '🗂️', label: 'Master Tables & Data' }] }
  ],

  PAGE_TABLES: {
    dashboard:  ['mix_design', 'materials', 'assets', 'expenses', 'orders', 'deliveries', 'payments', 'payment_rules', 'delivery_zones', 'clients', 'stocks', 'settings'],
    orders:     ['orders', 'clients', 'mix_design', 'materials', 'assets', 'expenses', 'deliveries', 'payments', 'payment_rules', 'delivery_zones', 'settings'],
    deliveries: ['deliveries', 'orders', 'clients', 'mix_design', 'settings'],
    payments:   ['payments', 'payment_rules', 'orders', 'clients', 'mix_design', 'materials', 'assets', 'expenses', 'delivery_zones', 'settings'],
    expenses:   ['expenses', 'settings'],
    fuel:       ['diesel_log', 'settings'],
    stock:      ['stocks', 'stock_movements', 'mix_design', 'materials', 'deliveries', 'orders', 'assets', 'expenses', 'payment_rules', 'delivery_zones', 'settings'],
    masters:    ['mix_design', 'materials', 'assets', 'clients', 'delivery_zones', 'payment_rules', 'settings', 'audit_log', 'orders', 'payments', 'expenses', 'deliveries', 'stocks', 'stock_movements', 'diesel_log'],
    print:      ['orders', 'clients', 'mix_design', 'materials', 'assets', 'expenses', 'deliveries', 'payments', 'payment_rules', 'delivery_zones', 'settings']
  },

  TRUCKS: ['AG 9I/4553', 'AG 2H/4721', 'AG 6N/9942', '3H/2588 AG', 'Multiple Trucks'],
  DELIVERY_STATUSES: ['Delivered', 'Partial', 'Pending', 'Cancelled'],
  EXPENSE_CATEGORIES: ['Maintenance & Repair', 'Vehicle Expenses', 'Tools & Equipment', 'General Expenses', 'Payroll', 'Diesel & Fuel', 'Electricity'],
  COST_CENTERS: ['Plant', 'Mixer / Fleet', 'Pump'],
  ASSET_REFS: [
    'AG 9I/4553', 'AG 2H/4721', 'AG 6N/9942', '3H/2588 AG', '3H/2586', '4J/6756',
    'JS-750 Plant', 'Liugong 856', '200KVA Gen', 'Putzmeister Pump',
    'Work Vehicle', 'Wash Pipe', 'Office Bike', 'Plant / Site'
  ],
  CCTV_CAMERAS: ['CAM-01 Gate / Weighbridge', 'CAM-02 Plant Batching', 'CAM-03 Diesel Tank', 'CAM-04 Mixer Yard', 'CAM-05 Store / Office']
};
