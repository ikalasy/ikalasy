/**
 * Chooses the BillingService for the current build.
 *   Android with EXPO_PUBLIC_REVENUECAT_ANDROID_KEY -> RevenueCat
 *   web, or a dev build without a key              -> in-memory mock
 *   release native build without a key (or iOS)   -> unavailable (always free, purchases fail)
 */
import { Platform } from 'react-native';
import type { BillingService } from '../domain/types';
import { MockBillingService } from './MockBillingService';
import { RevenueCatBillingService } from './RevenueCatBillingService';
import { UnavailableBillingService } from './UnavailableBillingService';

export type BillingKind = 'revenuecat' | 'mock' | 'unavailable';

export function chooseBillingKind(a: { platform: string; isDev: boolean; hasKey: boolean }): BillingKind {
  if (a.platform === 'android' && a.hasKey) return 'revenuecat';
  if (a.platform === 'web') return 'mock';
  if (a.isDev) return 'mock';
  return 'unavailable';
}

export function createBillingService(): BillingService {
  // EXPO_PUBLIC_* is inlined at build time; read it with a literal member access so Metro can replace it.
  const key = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '';
  const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
  const kind = chooseBillingKind({ platform: Platform.OS, isDev, hasKey: key.trim().length > 0 });
  if (kind === 'revenuecat') return new RevenueCatBillingService(key.trim());
  if (kind === 'mock') return new MockBillingService();
  return new UnavailableBillingService();
}

/** True for services that can actually sell (everything except UnavailableBillingService). */
export function canPurchase(service: BillingService): boolean {
  return !(service instanceof UnavailableBillingService)
    && (service as { purchasesAvailable?: boolean }).purchasesAvailable !== false;
}
