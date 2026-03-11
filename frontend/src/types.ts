export interface Product {
  product_id: string;
  name: string;
  price: number;
  barcode?: string;
  sku?: string;
  category?: string;
  stock: number;
  min_stock?: number;
  note?: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface SaleItem {
  product_id: string;
  name: string;
  price: number;
  quantity: number;
  total: number;
}

export interface Sale {
  sale_id: string;
  items: SaleItem[];
  total: number;
  payment_method: string;
  status: string;
  debt_id?: string;
  created_at: string;
}

export interface Payment {
  payment_id: string;
  amount: number;
  note?: string;
  date: string;
}

export interface Debt {
  debt_id: string;
  customer_name: string;
  phone?: string;
  original_amount: number;
  remaining_amount: number;
  note?: string;
  due_date?: string;
  reminder_enabled: boolean;
  sale_id?: string;
  status: string;
  display_status?: string;
  payments: Payment[];
  created_at: string;
  updated_at: string;
}

export interface DashboardData {
  revenue_today: number;
  sales_count_today: number;
  total_open_debt: number;
  overdue_debts_count: number;
  due_today_count: number;
  low_stock_count: number;
  low_stock_products: Product[];
  best_sellers: { product_id: string; name: string; total_qty: number; total_rev: number }[];
  overdue_debts: Debt[];
  due_today_debts: Debt[];
}
