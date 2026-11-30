import { create } from 'zustand';

interface UiState {
  isOrderModalOpen: boolean;
  selectedSymbol: string;
  orderType: 'BUY' | 'SELL';
  selectedProduct: 'MIS' | 'CNC';
  selectedQuantity: number;
  orderModalVersion: number;
  openOrderModal: (
    symbol: string,
    type: 'BUY' | 'SELL',
    options?: { product?: 'MIS' | 'CNC'; quantity?: number }
  ) => void;
  closeOrderModal: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  isOrderModalOpen: false,
  selectedSymbol: '',
  orderType: 'BUY',
  selectedProduct: 'MIS',
  selectedQuantity: 1,
  orderModalVersion: 0,
  openOrderModal: (symbol, type, options) => set((state) => ({
    isOrderModalOpen: true,
    selectedSymbol: symbol,
    orderType: type,
    selectedProduct: options?.product ?? 'MIS',
    selectedQuantity: options?.quantity ?? 1,
    orderModalVersion: state.orderModalVersion + 1,
  })),
  closeOrderModal: () => set({ isOrderModalOpen: false, selectedSymbol: '', selectedQuantity: 1 }),
}));
