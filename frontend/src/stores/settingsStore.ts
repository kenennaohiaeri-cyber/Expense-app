import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Currency {
  code: string;
  symbol: string;
  name: string;
}

export const CURRENCIES: Currency[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan' },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand' },
  { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling' },
  { code: 'GHS', symbol: 'GH₵', name: 'Ghanaian Cedi' },
];

interface SettingsState {
  currency: Currency;
  isLoading: boolean;
  setCurrency: (currency: Currency) => Promise<void>;
  loadSettings: () => Promise<void>;
  formatAmount: (amount: number) => string;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  currency: CURRENCIES[0], // Default to USD
  isLoading: true,

  setCurrency: async (currency: Currency) => {
    await AsyncStorage.setItem('currency', JSON.stringify(currency));
    set({ currency });
  },

  loadSettings: async () => {
    try {
      const currencyStr = await AsyncStorage.getItem('currency');
      if (currencyStr) {
        const currency = JSON.parse(currencyStr);
        set({ currency, isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch (error) {
      console.error('Error loading settings:', error);
      set({ isLoading: false });
    }
  },

  formatAmount: (amount: number) => {
    const { currency } = get();
    return `${currency.symbol}${amount.toLocaleString('en-US', { 
      minimumFractionDigits: 2,
      maximumFractionDigits: 2 
    })}`;
  },
}));
