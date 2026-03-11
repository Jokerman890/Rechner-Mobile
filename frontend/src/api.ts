const BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

async function apiCall(path: string, options?: RequestInit) {
  const url = `${BASE_URL}/api${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.detail || `API Fehler ${res.status}`);
  }
  const text = await res.text();
  if (!text) return null;
  return JSON.parse(text);
}

export const api = {
  // Products
  getProducts: (activeOnly = true) => apiCall(`/products?active_only=${activeOnly}`),
  getProduct: (id: string) => apiCall(`/products/${id}`),
  createProduct: (data: any) => apiCall('/products', { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: (id: string, data: any) => apiCall(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  archiveProduct: (id: string) => apiCall(`/products/${id}`, { method: 'DELETE' }),
  adjustStock: (id: string, data: any) => apiCall(`/products/${id}/stock`, { method: 'POST', body: JSON.stringify(data) }),

  // Sales
  createSale: (data: any) => apiCall('/sales', { method: 'POST', body: JSON.stringify(data) }),
  getSales: (limit = 50) => apiCall(`/sales?limit=${limit}`),
  getLastSale: () => apiCall('/sales/last'),
  voidSale: (id: string) => apiCall(`/sales/${id}/void`, { method: 'PUT' }),
  returnSale: (id: string) => apiCall(`/sales/${id}/return`, { method: 'POST' }),

  // Debts
  getDebts: (status?: string) => apiCall(`/debts${status ? `?status=${status}` : ''}`),
  getDebt: (id: string) => apiCall(`/debts/${id}`),
  createDebt: (data: any) => apiCall('/debts', { method: 'POST', body: JSON.stringify(data) }),
  updateDebt: (id: string, data: any) => apiCall(`/debts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  addPayment: (id: string, data: any) => apiCall(`/debts/${id}/payments`, { method: 'POST', body: JSON.stringify(data) }),

  // Dashboard
  getDashboard: () => apiCall('/dashboard'),

  // Inventory
  submitCount: (items: any[]) => apiCall('/inventory/count', { method: 'POST', body: JSON.stringify(items) }),
  getInventoryHistory: () => apiCall('/inventory/history'),

  // Demo Data
  loadDemoData: () => apiCall('/demo-data/load', { method: 'POST' }),
  deleteAllData: () => apiCall('/demo-data', { method: 'DELETE' }),

  // Health
  health: () => apiCall('/health'),
};
