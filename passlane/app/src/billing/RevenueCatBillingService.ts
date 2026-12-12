/**
 * BillingService backed by RevenueCat (react-native-purchases v12). Device builds only.
 * The native module is required lazily inside the class so the web bundle and Jest never load it.
 */
import type { BillingService, PlanOffer, PurchaseResult } from '../domain/types';
import type { CustomerInfo, PurchasesOfferings, PurchasesPackage } from 'react-native-purchases';
import {
  findPackage, isPlusFromCustomerInfo, offersFromOfferings, purchaseErrorToResult,
} from './revenueCatMapping';

type PurchasesModule = typeof import('react-native-purchases').default;

export class RevenueCatBillingService implements BillingService {
  private purchases: PurchasesModule | null = null;
  private initPromise: Promise<void> | null = null;
  private offerings: PurchasesOfferings | null = null;
  private listeners = new Set<(isPlus: boolean) => void>();
  private lastPlus: boolean | null = null;

  constructor(private readonly apiKey: string) {}

  private get rc(): PurchasesModule {
    if (!this.purchases) throw new Error('RevenueCat not initialised');
    return this.purchases;
  }

  init(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = (async () => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const mod = require('react-native-purchases') as { default: PurchasesModule };
        this.purchases = mod.default;
        this.purchases.configure({ apiKey: this.apiKey });
        this.purchases.addCustomerInfoUpdateListener(this.onCustomerInfo);
      })();
    }
    return this.initPromise;
  }

  private onCustomerInfo = (info: CustomerInfo) => {
    const plus = isPlusFromCustomerInfo(info);
    if (plus === this.lastPlus) return;
    this.lastPlus = plus;
    for (const cb of this.listeners) cb(plus);
  };

  async getAppUserId(): Promise<string> {
    await this.init();
    return this.rc.getAppUserID();
  }

  private async loadOfferings(): Promise<PurchasesOfferings | null> {
    await this.init();
    try {
      this.offerings = await this.rc.getOfferings();
    } catch {
      // keep the previous offerings (if any); the provider falls back to DEFAULT_OFFERS
    }
    return this.offerings;
  }

  async getOffers(): Promise<PlanOffer[]> {
    return offersFromOfferings(await this.loadOfferings());
  }

  async isPlus(): Promise<boolean> {
    await this.init();
    const plus = isPlusFromCustomerInfo(await this.rc.getCustomerInfo());
    this.lastPlus = plus;
    return plus;
  }

  async purchase(productId: string): Promise<PurchaseResult> {
    try {
      await this.init();
      const offerings = this.offerings ?? (await this.loadOfferings());
      const pkg = findPackage<PurchasesPackage>(offerings, productId);
      if (!pkg) return { status: 'error', message: 'This plan is not available right now. Please try again later.' };
      const { customerInfo } = await this.rc.purchasePackage(pkg);
      this.onCustomerInfo(customerInfo);
      if (isPlusFromCustomerInfo(customerInfo)) return { status: 'purchased' };
      return { status: 'error', message: 'Your purchase is pending. Plus will unlock once Google Play confirms the payment.' };
    } catch (err) {
      return purchaseErrorToResult(err);
    }
  }

  async restore(): Promise<boolean> {
    await this.init();
    const info = await this.rc.restorePurchases();
    this.onCustomerInfo(info);
    return isPlusFromCustomerInfo(info);
  }

  onEntitlementChange(cb: (isPlus: boolean) => void): () => void {
    this.listeners.add(cb);
    return () => { this.listeners.delete(cb); };
  }
}
