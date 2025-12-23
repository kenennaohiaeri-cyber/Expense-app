import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface Category {
  id: string;
  name: string;
  budget: number;
  workspace_id: string;
  created_at: string;
}

export interface Expense {
  id: string;
  amount: number;
  category_id: string;
  category_name: string;
  user_id: string;
  user_name: string;
  workspace_id: string;
  date: string;
}

export interface OverviewItem {
  category_id: string;
  category_name: string;
  budget: number;
  total_spent: number;
  status: string;
}

// Categories
export const getCategories = () => api.get<Category[]>('/categories');
export const createCategory = (name: string, budget: number) =>
  api.post<Category>('/categories', { name, budget });
export const deleteCategory = (id: string) => api.delete(`/categories/${id}`);

// Expenses
export const getExpenses = () => api.get<Expense[]>('/expenses');
export const getExpensesByCategory = (categoryId: string) =>
  api.get<Expense[]>(`/expenses/category/${categoryId}`);
export const createExpense = (amount: number, category_id: string) =>
  api.post<Expense>('/expenses', { amount, category_id });
export const deleteExpense = (id: string) => api.delete(`/expenses/${id}`);

// Overview
export const getOverview = () => api.get<OverviewItem[]>('/overview');

export default api;
