const { contextBridge, ipcRenderer } = require('electron')

// Expose safe API to renderer process
contextBridge.exposeInMainWorld('api', {
  // ── Window controls ──────────────────────────────────────────────
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximize: () => ipcRenderer.invoke('window:maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  },

  // ── Auth ─────────────────────────────────────────────────────────
  auth: {
    login:              (credentials) => ipcRenderer.invoke('auth:login',              credentials),
    createDefaultAdmin: ()            => ipcRenderer.invoke('auth:createDefaultAdmin'),
    changePassword:     (data)        => ipcRenderer.invoke('auth:changePassword',     data),
  },

  // ── Users ────────────────────────────────────────────────────────
  users: {
    list: () => ipcRenderer.invoke('users:list'),
    create: (data) => ipcRenderer.invoke('users:create', data),
  },

  // ── Tables ───────────────────────────────────────────────────────
  tables: {
    list:           ()     => ipcRenderer.invoke('tables:list'),
    update:         (data) => ipcRenderer.invoke('tables:update', data),
    getWithOrders:  ()     => ipcRenderer.invoke('tables:getWithOrders'),
    setStatus:      (data) => ipcRenderer.invoke('tables:setStatus', data),
    getActiveOrder: (id)   => ipcRenderer.invoke('tables:getActiveOrder', id),
    create:         (data) => ipcRenderer.invoke('tables:create', data),
    delete:         (id)   => ipcRenderer.invoke('tables:delete', id),
    saveLayout:     (data) => ipcRenderer.invoke('tables:saveLayout', data),
  },

  // ── Products ─────────────────────────────────────────────────────
  products: {
    list:         ()     => ipcRenderer.invoke('products:list'),
    listAll:      ()     => ipcRenderer.invoke('products:listAll'),
    create:       (data) => ipcRenderer.invoke('products:create', data),
    update:       (data) => ipcRenderer.invoke('products:update', data),
    toggleActive: (data) => ipcRenderer.invoke('products:toggleActive', data),
  },

  // ── Categories ───────────────────────────────────────────────────
  categories: {
    list:   ()     => ipcRenderer.invoke('categories:list'),
    create: (data) => ipcRenderer.invoke('categories:create', data),
    update: (data) => ipcRenderer.invoke('categories:update', data),
    delete: (data) => ipcRenderer.invoke('categories:delete', data),
  },

  // ── Orders ───────────────────────────────────────────────────────
  orders: {
    list:          (filters) => ipcRenderer.invoke('orders:list', filters),
    getOpen:       ()        => ipcRenderer.invoke('orders:getOpen'),
    getDetail:     (id)      => ipcRenderer.invoke('orders:getDetail', id),
    open:          (data)    => ipcRenderer.invoke('orders:open', data),
    create:        (data)    => ipcRenderer.invoke('orders:create', data),
    getItems:      (id)      => ipcRenderer.invoke('orders:getItems', id),
    addItem:       (data)    => ipcRenderer.invoke('orders:addItem', data),
    updateItem:    (data)    => ipcRenderer.invoke('orders:updateItem', data),
    applyDiscount: (data)    => ipcRenderer.invoke('orders:applyDiscount', data),
    pay:           (data)    => ipcRenderer.invoke('orders:pay', data),
    cancel:          (data)    => ipcRenderer.invoke('orders:cancel', data),
    forceCancel:     (data)    => ipcRenderer.invoke('orders:forceCancel', data),
    updateStatus:    (data)    => ipcRenderer.invoke('orders:updateStatus', data),
    getWaiterStats:  (data)    => ipcRenderer.invoke('orders:getWaiterStats', data),
  },

  // ── Shifts ───────────────────────────────────────────────────────
  shifts: {
    open:       (data) => ipcRenderer.invoke('shifts:open',       data),
    close:      (data) => ipcRenderer.invoke('shifts:close',      data),
    getActive:  ()     => ipcRenderer.invoke('shifts:getActive'),
    list:       ()     => ipcRenderer.invoke('shifts:list'),
    getSummary: (data) => ipcRenderer.invoke('shifts:getSummary', data),
  },

  // ── Receipts ─────────────────────────────────────────────────────
  receipts: {
    print:      (data) => ipcRenderer.invoke('receipts:print',      data),
    getPending: ()     => ipcRenderer.invoke('receipts:getPending'),
  },

  // ── Expenses ─────────────────────────────────────────────────────
  expenses: {
    list:    (p) => ipcRenderer.invoke('expenses:list',    p),
    create:  (d) => ipcRenderer.invoke('expenses:create',  d),
    update:  (d) => ipcRenderer.invoke('expenses:update',  d),
    delete:  (d) => ipcRenderer.invoke('expenses:delete',  d),
    summary: (p) => ipcRenderer.invoke('expenses:summary', p),
  },

  // ── Staff Payments ────────────────────────────────────────────────
  staff_payments: {
    list:   (p) => ipcRenderer.invoke('staff_payments:list',   p),
    create: (d) => ipcRenderer.invoke('staff_payments:create', d),
    delete: (d) => ipcRenderer.invoke('staff_payments:delete', d),
  },

  // ── Settings ─────────────────────────────────────────────────────
  settings: {
    get: ()     => ipcRenderer.invoke('settings:get'),
    set: (data) => ipcRenderer.invoke('settings:set', data),
  },

  // ── Branding ─────────────────────────────────────────────────────
  branding: {
    uploadLogo: ()     => ipcRenderer.invoke('branding:uploadLogo'),
    removeLogo: ()     => ipcRenderer.invoke('branding:removeLogo'),
    getLogoUrl: ()     => ipcRenderer.invoke('branding:getLogoUrl'),
  },

  // ── Staff ────────────────────────────────────────────────────────
  staff: {
    list:             ()     => ipcRenderer.invoke('staff:list'),
    create:           (data) => ipcRenderer.invoke('staff:create',           data),
    update:           (data) => ipcRenderer.invoke('staff:update',           data),
    setPassword:      (data) => ipcRenderer.invoke('staff:setPassword',      data),
    toggleActive:     (data) => ipcRenderer.invoke('staff:toggleActive',     data),
    delete:           (data) => ipcRenderer.invoke('staff:delete',           data),
    // File uploads
    uploadPhoto:      (data) => ipcRenderer.invoke('staff:uploadPhoto',      data),
    removePhoto:      (data) => ipcRenderer.invoke('staff:removePhoto',      data),
    uploadDocument:   (data) => ipcRenderer.invoke('staff:uploadDocument',   data),
    removeDocument:   (data) => ipcRenderer.invoke('staff:removeDocument',   data),
    openDocument:     (data) => ipcRenderer.invoke('staff:openDocument',     data),
    // PDF document generation
    generateDocument:        (data) => ipcRenderer.invoke('staff:generateDocument',        data),
    listDocuments:           (data) => ipcRenderer.invoke('staff:listDocuments',           data),
    openGeneratedDocument:   (data) => ipcRenderer.invoke('staff:openGeneratedDocument',   data),
    // Activity report
    getActivity:             (data) => ipcRenderer.invoke('staff:getActivity',             data),
  },

  // ── Document Templates ────────────────────────────────────────
  templates: {
    list:   ()     => ipcRenderer.invoke('templates:list'),
    update: (data) => ipcRenderer.invoke('templates:update', data),
  },

  // ── Admin ─────────────────────────────────────────────────────
  admin: {
    resetData: () => ipcRenderer.invoke('admin:resetData'),
  },

  // ── Inventory ────────────────────────────────────────────────────
  inventory: {
    getProducts:  ()     => ipcRenderer.invoke('inventory:getProducts'),
    adjust:       (data) => ipcRenderer.invoke('inventory:adjust',      data),
    getMovements: (data) => ipcRenderer.invoke('inventory:getMovements', data),
  },

  // ── Reports ──────────────────────────────────────────────────────
  reports: {
    getSummary:     (range)  => ipcRenderer.invoke('reports:getSummary',     range),
    getSalesByDay:  (range)  => ipcRenderer.invoke('reports:getSalesByDay',  range),
    getHourlySales: (range)  => ipcRenderer.invoke('reports:getHourlySales', range),
    getTopProducts: (params) => ipcRenderer.invoke('reports:getTopProducts', params),
    getInvoices:    (params) => ipcRenderer.invoke('reports:getInvoices',    params),
    exportCsv:      (data)   => ipcRenderer.invoke('reports:exportCsv',      data),
  },
})
