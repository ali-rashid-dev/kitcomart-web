import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AppClientShell } from './AppClientShell';

export const metadata: Metadata = {
  title: 'KitcoMart — Quick E-commerce for Daily Essentials',
  description: 'Fast delivery, affordable prices, quality products, easy shopping, secure payments, wide range, discounts, satisfaction, and easy returns for daily products and monthly groceries.',
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function AppLayout({ children }: RootLayoutProps) {
  return <AppClientShell>{children}</AppClientShell>;
}
