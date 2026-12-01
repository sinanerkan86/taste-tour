import { Capacitor } from '@capacitor/core';
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';
import { CONSUMABLE_IDS, ONE_TIME_IDS, PRODUCT_IDS, type ConsumableId, type OneTimeId, type ProductId } from '../../core/economy';

// In-app purchases. Game code only talks to this interface: the browser uses a fake store for testing, the Android build
// Google Play Billing. One-time products are kept forever (acknowledged, never consumed). Consumables are bought again and
// again: the store leaves the purchase unconsumed (and unacknowledged) until the game has paid it out and saved, then the
// game calls consume(); a purchase found unconsumed at start-up or on "Restore purchases" is paid out by the game unless its
// token was already paid out (the save remembers the recent tokens), and then consumed.

export type PurchaseResult = 'purchased' | 'cancelled' | 'failed';

// The outcome of a purchase. For a consumable that went through, `token` is the Google Play purchase token to remember and
// consume; without it (the library gave none) the game finds the purchase through pendingConsumables() instead.
export interface PurchaseOutcome {
  result: PurchaseResult;
  token?: string;
}

// A consumable purchase that went through but is not consumed yet.
export interface PendingConsumable {
  id: ConsumableId;
  token: string;
}

export interface StoreService {
  // Localized prices of the products the store sells right now (missing ones are not on sale).
  prices(): Promise<Partial<Record<ProductId, string>>>;
  purchase(id: ProductId): Promise<PurchaseOutcome>;
  // One-time products the player owns according to the store; null when the store could not be asked.
  owned(): Promise<OneTimeId[] | null>;
  // Consumable purchases that went through and are not consumed yet; null when the store could not be asked.
  pendingConsumables(): Promise<PendingConsumable[] | null>;
  // Consumes a paid-out consumable purchase so the product can be bought again. Resolves whether it worked.
  consume(token: string): Promise<boolean>;
}

const isProduct = (id: string): id is ProductId => (PRODUCT_IDS as readonly string[]).includes(id);
const isOneTime = (id: string): id is OneTimeId => (ONE_TIME_IDS as readonly string[]).includes(id);
const isConsumableId = (id: string): id is ConsumableId => (CONSUMABLE_IDS as readonly string[]).includes(id);

// Google Play purchase state of a completed purchase ("2" is pending, e.g. paid in cash later).
const PURCHASED = '1';

class PlayStoreService implements StoreService {
  async prices(): Promise<Partial<Record<ProductId, string>>> {
    try {
      const { isBillingSupported } = await NativePurchases.isBillingSupported();
      if (!isBillingSupported) return {};
      const { products } = await NativePurchases.getProducts({ productIdentifiers: [...PRODUCT_IDS], productType: PURCHASE_TYPE.INAPP });
      const prices: Partial<Record<ProductId, string>> = {};
      for (const product of products) if (isProduct(product.identifier)) prices[product.identifier] = product.priceString;
      return prices;
    } catch (error) {
      console.warn('Store prices failed', error);
      return {};
    }
  }

  async purchase(id: ProductId): Promise<PurchaseOutcome> {
    try {
      // A consumable is flagged as one and left unacknowledged: the plugin then waits for our consumePurchase() (Play refunds an
      // unacknowledged purchase after 3 days, so it must be consumed once the game has paid it out).
      const consumable = isConsumableId(id);
      const transaction = await NativePurchases.purchaseProduct({
        productIdentifier: id,
        productType: PURCHASE_TYPE.INAPP,
        ...(consumable && { isConsumable: true, autoAcknowledgePurchases: false }),
      });
      // A pending purchase is granted later, when owned() finds it completed.
      if (transaction.purchaseState !== undefined && transaction.purchaseState !== PURCHASED) return { result: 'failed' };
      return { result: 'purchased', token: transaction.purchaseToken ?? transaction.transactionId };
    } catch (error) {
      const message = String((error as { message?: string })?.message ?? error).toLowerCase();
      if (message.includes('cancel')) return { result: 'cancelled' };
      console.warn('Purchase failed', error);
      return { result: 'failed' };
    }
  }

  private async completed(): Promise<{ id: string; token: string }[] | null> {
    try {
      const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP });
      return purchases
        .filter((purchase) => purchase.purchaseState === undefined || purchase.purchaseState === PURCHASED)
        .map((purchase) => ({ id: purchase.productIdentifier, token: purchase.purchaseToken ?? purchase.transactionId }));
    } catch (error) {
      console.warn('Store purchases failed', error);
      return null;
    }
  }

  async owned(): Promise<OneTimeId[] | null> {
    const purchases = await this.completed();
    return purchases === null ? null : purchases.map((purchase) => purchase.id).filter(isOneTime);
  }

  // Consumed purchases no longer show up in getPurchases(), so whatever consumable is listed has not been consumed yet.
  async pendingConsumables(): Promise<PendingConsumable[] | null> {
    const purchases = await this.completed();
    if (purchases === null) return null;
    return purchases.flatMap((purchase) => (isConsumableId(purchase.id) && purchase.token ? [{ id: purchase.id, token: purchase.token }] : []));
  }

  async consume(token: string): Promise<boolean> {
    try {
      await NativePurchases.consumePurchase({ purchaseToken: token });
      return true;
    } catch (error) {
      console.warn('Consuming a purchase failed', error);
      return false;
    }
  }
}

const TEST_PRICES: Record<ProductId, string> = {
  no_ads: '$3.99',
  golden_kitchen: '$4.99',
  starter_pack: '$1.99',
  franchise_kit: '$2.99',
  chef_cards_small: '$0.99',
  chef_cards_big: '$2.99',
  rush_day: '$1.49',
  cash_crate: '$1.99',
};

// Stand-in for Google Play while developing in the browser: a confirmation overlay. Bought
// products live only in the game save, so owned() and pendingConsumables() report nothing.
class TestStoreService implements StoreService {
  async prices(): Promise<Partial<Record<ProductId, string>>> {
    return { ...TEST_PRICES };
  }

  async owned(): Promise<OneTimeId[] | null> {
    return [];
  }

  async pendingConsumables(): Promise<PendingConsumable[] | null> {
    return [];
  }

  async consume(): Promise<boolean> {
    return true;
  }

  purchase(id: ProductId): Promise<PurchaseOutcome> {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.style.cssText =
        'position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;align-items:center;' +
        'justify-content:center;gap:24px;background:rgba(10,10,20,0.92);color:#fff;font:600 22px system-ui,sans-serif';
      const title = document.createElement('div');
      title.textContent = `Test purchase: ${id} (${TEST_PRICES[id]})`;
      title.style.cssText = 'font-size:28px';
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:16px';
      const button = (label: string, color: string, result: PurchaseResult) => {
        const element = document.createElement('button');
        element.textContent = label;
        element.style.cssText = `padding:12px 28px;border:0;border-radius:12px;font:600 20px system-ui,sans-serif;cursor:pointer;background:${color}`;
        element.addEventListener('click', () => {
          overlay.remove();
          resolve(result === 'purchased' ? { result, token: `test-${Date.now()}-${Math.floor(Math.random() * 1e6)}` } : { result });
        });
        return element;
      };
      row.append(button('Buy', '#f4b400', 'purchased'), button('Cancel', '#888', 'cancelled'), button('Fail', '#c0392b', 'failed'));
      overlay.append(title, row);
      document.body.append(overlay);
    });
  }
}

export const store: StoreService = Capacitor.isNativePlatform() ? new PlayStoreService() : new TestStoreService();
