'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { CartItem, Product } from '@/types';
import { CartTotals, cartTotals, unitPriceOf } from '@/lib/pricing';

interface CartContextType {
  cart: CartItem[];
  addToCart: (product: Product, selectedOptions: Record<string, string>, quantity?: number) => void;
  removeFromCart: (index: number) => void;
  updateQuantity: (index: number, quantity: number) => void;
  clearCart: () => void;
  totalItemCount: number;
  totalProductPrice: number;
  deliveryFee: number;
  finalPrice: number;
  /** 배송비 상세(택배 그룹 / 직접배송 그룹) 포함 계산 결과 */
  totals: CartTotals;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load cart from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('canocano_cart');
      if (saved) {
        setCart(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load cart from storage', e);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // Save cart to localStorage
  useEffect(() => {
    if (isLoaded) {
      try {
        localStorage.setItem('canocano_cart', JSON.stringify(cart));
      } catch (e) {
        console.error('Failed to save cart', e);
      }
    }
  }, [cart, isLoaded]);

  const addToCart = (product: Product, selectedOptions: Record<string, string>, quantity = 1) => {
    // 옵션 추가금을 반영한 1개 단가
    const unitPrice = unitPriceOf(product, selectedOptions);
    const addQuantity = Math.max(1, quantity);

    setCart((prev) => {
      // Check if identical item already exists
      const existingIndex = prev.findIndex(
        (item) =>
          item.productId === product.id &&
          JSON.stringify(item.selectedOptions) === JSON.stringify(selectedOptions)
      );

      if (existingIndex > -1) {
        const next = [...prev];
        next[existingIndex] = {
          ...next[existingIndex],
          product,
          // 담는 시점의 최신 상품가·옵션 추가금으로 단가를 갱신한다.
          unitPrice,
          quantity: next[existingIndex].quantity + addQuantity,
        };
        return next;
      } else {
        return [
          ...prev,
          {
            productId: product.id,
            product,
            selectedOptions,
            quantity: addQuantity,
            unitPrice,
          },
        ];
      }
    });
  };

  const removeFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const updateQuantity = (index: number, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(index);
      return;
    }
    setCart((prev) => {
      const next = [...prev];
      next[index].quantity = quantity;
      return next;
    });
  };

  const clearCart = () => {
    setCart([]);
  };

  const totals = cartTotals(cart);
  const {
    totalItemCount,
    totalProductPrice,
    deliveryFee,
    finalPrice,
  } = totals;

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        totalItemCount,
        totalProductPrice,
        deliveryFee,
        finalPrice,
        totals,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
