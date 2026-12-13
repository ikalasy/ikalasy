/**
 * BillingService backed by RevenueCat (react-native-purchases v12). Device builds only.
 * The native module is required lazily inside the class so the web bundle and Jest never load it.
 *
 * Products: the Pro subscriptions (passlane_pro_annual, passlane_pro_monthly; entitlement `pro`)
 * and the one-time, non-consumable Full Unlock (passlane_full_unlock; entitlement `unlock`). The
 * unlock is bought through the offering's lifetime package when it is in the offering, otherwise
 * straight by product id; restorePurchases() brings both back.
 */
import type { BillingService, PlanOffer, PurchaseResult, Tier } from '../domain/types';
import type { CustomerInfo, PurchasesOfferings, PurchasesPackage, PurchasesStoreProduct } from 'react-native-purchases';
import { PRODUCT_IDS } from '../domain/pricing';
import {
  findPackage, offerFromProduct, offersFromOfferings, purchaseErrorToResult, tierAtLeast, tierForProductId, tierFromCustomerInfo,
} from './revenueCatMapping';

type PurchasesModule = typeof import('react-native-purchases').default;

export class RevenueCatBillingService implements BillingService {
  private purchases: PurchasesModule | null = null;
  private initPromise: Promise<void> | null = null;
  private offerings: PurchasesOfferings | null = null;
  private unlockProduct: PurchasesStoreProduct | null = null;
  private listeners = new Set<(tier: Tier) => void>();
  private lastTier: Tier | null = null;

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
    const tier = tierFromCustomerInfo(info);
    if (tier === this.lastTier) return;
    this.lastTier = tier;
    for (const cb of this.listeners) cb(tier);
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

  /** The one-time product fetched directly, for when it is not in any offering. */
  private async loadUnlockProduct(): Promise<PurchasesStoreProduct | null> {
    if (this.unlockProduct) return this.unlockProduct;
    try {
      const products = await this.rc.getProducts([PRODUCT_IDS.unlock], this.rc.PRODUCT_CATEGORY.NON_SUBSCRIPTION);
      this.unlockProduct = products.find((p) => p.identifier.split(':')[0] === PRODUCT_IDS.unlock) ?? null;
    } catch {
      this.unlockProduct = null;
    }
    return this.unlockProduct;
  }

  async getOffers(): Promise<PlanOffer[]> {
    const offers = offersFromOfferings(await this.loadOfferings());
    if (!offers.some((o) => o.plan === 'unlock')) {
      const product = await this.loadUnlockProduct();
      const offer = product ? offerFromProduct(product) : null;
      if (offer) offers.push(offer);
    }
    return offers;
  }

  async getTier(): Promise<Tier> {
    await this.init();
    const tier = tierFromCustomerInfo(await this.rc.getCustomerInfo());
    this.lastTier = tier;
    return tier;
  }

  async purchase(productId: string): Promise<PurchaseResult> {
    try {
      await this.init();
      const wanted = tierForProductId(productId);
      const offerings = this.offerings ?? (await this.loadOfferings());
      const pkg = findPackage<PurchasesPackage>(offerings, productId);
      let customerInfo: CustomerInfo;
      if (pkg) {
        ({ customerInfo } = await this.rc.purchasePackage(pkg));
      } else if (wanted === 'unlock') {
        const product = await this.loadUnlockProduct();
        if (!product) return { status: 'error', message: 'Full Unlock is not available right now. Please try again later.' };
        ({ customerInfo } = await this.rc.purchaseStoreProduct(product));
      } else {
        return { status: 'error', message: 'This plan is not available right now. Please try again later.' };
      }
      this.onCustomerInfo(customerInfo);
      if (wanted && tierAtLeast(tierFromCustomerInfo(customerInfo), wanted)) return { status: 'purchased' };
      return { status: 'error', message: 'Your purchase is pending. It will unlock once Google Play confirms the payment.' };
    } catch (err) {
      return purchaseErrorToResult(err);
    }
  }

  async restore(): Promise<Tier> {
    await this.init();
    const info = await this.rc.restorePurchases();
    this.onCustomerInfo(info);
    return tierFromCustomerInfo(info);
  }

  onEntitlementChange(cb: (tier: Tier) => void): () => void {
    this.listeners.add(cb);
    return () => { this.listeners.delete(cb); };
  }
}
