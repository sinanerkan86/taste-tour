import Phaser from 'phaser';
import { ADS, SHOP, franchiseOfferActive, franchiseOfferSeconds, kitValueMultiplier, payoutIncome, type EconomyState, type OneTimeId, type ProductId } from '../../core/economy';
import { formatNumber } from '../../core/format';
import { t, tDurationShort, type TranslationKey } from '../../i18n';
import { PALETTE } from '../config';
import { ART_RES, ellipse, paintTexture } from '../view/paint';
import { BUTTON_STYLES, Button } from './Button';
import { chefCardIcon, giftIcon } from './icons';
import { createModalCard } from './modalCard';
import { card, outlined, plain, wrapStyle } from './style';

const CARD_WIDTH = 960;
const ITEM = { width: 880, height: 216, gap: 18 };
const TABS_Y = 192;
const ITEMS_TOP = 282;
const CARD_HEIGHT = ITEMS_TOP + 4 * (ITEM.height + ITEM.gap) + 240;
const TEXT_X = 190;
const PRICE = { width: 230, height: 92 };

export type ShopTab = 'specials' | 'packs';
const SPECIALS: ProductId[] = ['franchise_kit', 'starter_pack', 'golden_kitchen', 'no_ads'];
const PACKS: ProductId[] = ['chef_cards_small', 'chef_cards_big', 'rush_day', 'cash_crate'];

const ITEM_LOOKS = {
  normal: { top: 0xffffff, bottom: 0xfff0d6, border: 0xe6c49a, radius: 28 },
  best: { top: 0xfffbea, bottom: 0xffe08a, border: 0xf0a020, radius: 28, borderWidth: 6 },
  owned: { top: 0xf2f8ec, bottom: 0xdcebcf, border: 0x8cc46e, radius: 28 },
};

export interface ShopActions {
  // Runs the store purchase and grants it; resolves when the store is done.
  buy(id: ProductId): Promise<void>;
  restore(): Promise<void>;
}

interface ItemView {
  id: ProductId;
  tab: ShopTab;
  root: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Image;
  button: Button;
  // The franchise kit's countdown and discount badge.
  countdown?: Phaser.GameObjects.Text;
  // The cash crate's money amount under its coin.
  amount?: Phaser.GameObjects.Text;
}

// "47:12:05" for a number of seconds.
export function countdownText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

// The "No Ads" badge: the ad screen crossed out in red.
function noAdsIcon(scene: Phaser.Scene): string {
  return paintTexture(scene, 'icon-no-ads', 120, 120, (ctx) => {
    ctx.translate(60, 60);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2618';
    ctx.beginPath();
    ctx.roundRect(-30, -22, 60, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-8, -12);
    ctx.lineTo(14, 0);
    ctx.lineTo(-8, 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e8463a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 45, 0, Math.PI * 2);
    ctx.moveTo(-32, -32);
    ctx.lineTo(32, 32);
    ctx.stroke();
  });
}

// The Rush clock: a cream clock face with a green ring, for packs that hold Rush time.
export function rushClockIcon(scene: Phaser.Scene): string {
  return paintTexture(scene, 'icon-rush-clock', 96, 96, (ctx) => {
    ctx.translate(48, 48);
    ctx.fillStyle = 'rgba(40,20,10,0.3)';
    ellipse(ctx, 2, 5, 40, 40);
    ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ellipse(ctx, 0, 0, 40, 40);
    ctx.fill();
    ctx.strokeStyle = '#5cc23a';
    ctx.lineWidth = 8;
    ellipse(ctx, 0, 0, 37, 37);
    ctx.stroke();
    ctx.strokeStyle = '#5a3a1c';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 27, Math.sin(a) * 27);
      ctx.lineTo(Math.cos(a) * 31, Math.sin(a) * 31);
      ctx.stroke();
    }
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -22);
    ctx.moveTo(0, 0);
    ctx.lineTo(15, 8);
    ctx.stroke();
  });
}

// The shop: two tabs. Specials: the limited franchise kit (while it runs), the starter pack, Golden Kitchen and No Ads (one-time
// products, with prices from the store). Packs: four consumables that can be bought again and again.
export class ShopModal extends Phaser.GameObjects.Container {
  private readonly items: ItemView[] = [];
  private readonly tabButtons: Record<ShopTab, Button>;
  private tab: ShopTab = 'specials';
  private prices: Partial<Record<ProductId, string>> | null = null;
  private busy = false;
  private readonly itemsTop: number;

  constructor(
    scene: Phaser.Scene,
    private readonly economy: () => EconomyState,
    prices: Promise<Partial<Record<ProductId, string>>>,
    private readonly actions: ShopActions,
    depth: number,
    startTab: ShopTab = 'specials',
  ) {
    super(scene, 0, 0);
    this.tab = startTab;
    const modal = createModalCard(scene, CARD_WIDTH, CARD_HEIGHT, t('shop.title'));
    const { cx, top } = modal;
    this.itemsTop = top + ITEMS_TOP;
    const children: Phaser.GameObjects.GameObject[] = [...modal.objects];

    const tabWidth = 400;
    this.tabButtons = {
      specials: new Button(scene, cx - tabWidth / 2 - 12, top + TABS_Y, tabWidth, 80, () => this.showTab('specials')),
      packs: new Button(scene, cx + tabWidth / 2 + 12, top + TABS_Y, tabWidth, 80, () => this.showTab('packs')),
    };
    this.tabButtons.specials.setLabel(t('shop.tab.specials'));
    this.tabButtons.packs.setLabel(t('shop.tab.packs'));
    children.push(this.tabButtons.specials, this.tabButtons.packs);

    [...SPECIALS.map((id) => [id, 'specials'] as const), ...PACKS.map((id) => [id, 'packs'] as const)].forEach(([id, tab]) => {
      const view = this.createItem(scene, cx, id, tab);
      this.items.push(view);
      children.push(view.root);
    });

    const restore = new Button(scene, cx, top + CARD_HEIGHT - 190, 460, 80, () => void this.run(() => this.actions.restore()));
    restore.setLabel(t('shop.restore')).setButtonStyle(BUTTON_STYLES.toggle);
    const close = new Button(scene, cx, top + CARD_HEIGHT - 80, 320, 90, () => this.destroy());
    close.setLabel(t('settings.close')).setButtonStyle(BUTTON_STYLES.primary);
    children.push(restore, close);

    this.add(children);
    this.setDepth(depth);
    scene.add.existing(this);
    this.render();
    void prices.then((loaded) => {
      this.prices = loaded;
      this.render();
    });
    // The franchise kit's countdown ticks every second.
    const ticker = scene.time.addEvent({ delay: 1000, loop: true, callback: () => this.render() });
    this.once(Phaser.GameObjects.Events.DESTROY, () => ticker.remove());
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 200 });
  }

  private showTab(tab: ShopTab): void {
    if (this.tab === tab) return;
    this.tab = tab;
    this.render();
  }

  // One product's card, built around its own origin (x = the card's middle) so the list can move it.
  private createItem(scene: Phaser.Scene, cx: number, id: ProductId, tab: ShopTab): ItemView {
    const left = -ITEM.width / 2;
    const bg = scene.add.image(0, 0, '__DEFAULT').setScale(1 / ART_RES);
    const objects: Phaser.GameObjects.GameObject[] = [bg];
    const iconX = left + 95;
    const label = (x: number, y: number, text: string, size = 36) => scene.add.text(x, y, text, outlined(size, { color: 0xffe066, stroke: 0x8a4a00 })).setOrigin(0.5);
    let nameKey: TranslationKey;
    let cashAmount: Phaser.GameObjects.Text | undefined;
    if (id === 'no_ads') {
      nameKey = 'shop.noAds.name';
      objects.push(scene.add.image(iconX, 0, noAdsIcon(scene)).setScale(1.1 / ART_RES));
    } else if (id === 'golden_kitchen') {
      nameKey = 'shop.golden.name';
      objects.push(scene.add.image(iconX, -8, 'coin').setScale(1.9));
      objects.push(label(iconX + 30, 34, `x${SHOP.goldenIncome}`, 46));
    } else if (id === 'starter_pack') {
      nameKey = 'shop.starter.name';
      objects.push(scene.add.image(iconX, -4, giftIcon(scene)).setScale(2.1 / ART_RES));
      objects.push(scene.add.image(iconX + 44, 40, chefCardIcon(scene)).setScale(1.1 / ART_RES).setAngle(12));
    } else if (id === 'franchise_kit') {
      nameKey = 'shop.kit.name';
      objects.push(scene.add.image(iconX - 6, -14, giftIcon(scene)).setScale(2.1 / ART_RES));
      objects.push(scene.add.image(iconX + 40, 30, chefCardIcon(scene)).setScale(1.0 / ART_RES).setAngle(12));
      objects.push(scene.add.image(iconX - 40, 34, rushClockIcon(scene)).setScale(0.55 / ART_RES));
    } else if (id === 'chef_cards_small' || id === 'chef_cards_big') {
      nameKey = id === 'chef_cards_small' ? 'shop.cardsSmall.name' : 'shop.cardsBig.name';
      const big = id === 'chef_cards_big';
      objects.push(scene.add.image(iconX - 18, -10, chefCardIcon(scene)).setScale((big ? 1.5 : 1.2) / ART_RES).setAngle(-14));
      objects.push(scene.add.image(iconX + 8, -14, chefCardIcon(scene)).setScale((big ? 1.5 : 1.2) / ART_RES).setAngle(2));
      if (big) objects.push(scene.add.image(iconX + 34, -8, chefCardIcon(scene)).setScale(1.5 / ART_RES).setAngle(16));
      objects.push(label(iconX + 4, 56, `x${SHOP.packs[id].cards}`, 42));
    } else if (id === 'rush_day') {
      nameKey = 'shop.rushDay.name';
      objects.push(scene.add.image(iconX, -10, rushClockIcon(scene)).setScale(1.25 / ART_RES));
      objects.push(label(iconX, 56, tDurationShort(SHOP.packs.rush_day.rush), 42));
    } else {
      nameKey = 'shop.cash.name';
      objects.push(scene.add.image(iconX, -12, 'coin').setScale(1.9));
      cashAmount = label(iconX, 56, '', 36);
      objects.push(cashAmount);
    }
    const textWidth = ITEM.width - TEXT_X - PRICE.width - 40;
    const name = scene.add.text(left + TEXT_X, -80, t(nameKey), plain(38, PALETTE.ink, true)).setOrigin(0, 0);
    name.setScale(Math.min(1, textWidth / name.width));
    const desc = scene.add.text(left + TEXT_X, -28, '', { ...plain(26, PALETTE.muted), wordWrap: wrapStyle(textWidth), lineSpacing: 4 }).setOrigin(0, 0);
    desc.setName('desc');
    const button = new Button(scene, ITEM.width / 2 - PRICE.width / 2 - 24, 8, PRICE.width, PRICE.height, () => void this.run(() => this.actions.buy(id)));
    button.sound = 'buy';
    objects.push(name, desc, button);
    const root = scene.add.container(cx, 0, objects);
    const view: ItemView = { id, tab, root, bg, button, amount: cashAmount };
    // Ribbons: the best value pack, and the franchise kit's limited offer with its countdown and discount badge.
    if (id === SHOP.bestPack) {
      root.add(scene.add.text(ITEM.width / 2 - PRICE.width / 2 - 24, -ITEM.height / 2 + 4, t('shop.best'), { ...plain(22, 0xffffff, true), backgroundColor: '#e8463a', padding: { x: 12, y: 4 } }).setOrigin(0.5));
    }
    if (id === 'franchise_kit') {
      root.add(scene.add.text(left + 14, -ITEM.height / 2 + 4, t('shop.kit.ribbon'), { ...plain(22, 0xffffff, true), backgroundColor: '#e8463a', padding: { x: 12, y: 4 } }).setOrigin(0, 0.5));
      view.countdown = scene.add.text(left + TEXT_X, ITEM.height / 2 - 40, '', plain(28, 0xc0392b, true)).setOrigin(0, 0.5);
      const badge = scene.add.container(ITEM.width / 2 - 100, -ITEM.height / 2 + 6, [
        scene.add.text(0, 0, t('shop.kit.value', { value: kitValueMultiplier() }), { ...outlined(24), backgroundColor: '#e8463a', padding: { x: 12, y: 6 } }).setOrigin(0.5),
      ]);
      root.add([view.countdown, badge]);
      scene.tweens.add({ targets: badge, scale: 1.1, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    return view;
  }

  private description(id: ProductId): string {
    const state = this.economy();
    const base = payoutIncome(state);
    const rush = (seconds: number) => tDurationShort(seconds);
    switch (id) {
      case 'no_ads':
        return t('shop.noAds.desc');
      case 'golden_kitchen':
        return t('shop.golden.desc', { multiplier: SHOP.goldenIncome });
      case 'starter_pack':
        return t('shop.starter.desc', { money: formatNumber(SHOP.starter.money * base), rush: rush(SHOP.starter.rush), multiplier: ADS.rushMultiplier, cards: SHOP.starter.cards });
      case 'franchise_kit':
        return t('shop.kit.desc', { money: formatNumber(SHOP.franchiseKit.money * base), rush: rush(SHOP.franchiseKit.rush), multiplier: ADS.rushMultiplier, cards: SHOP.franchiseKit.cards });
      case 'chef_cards_small':
        return t('shop.cardsSmall.desc', { cards: SHOP.packs.chef_cards_small.cards });
      case 'chef_cards_big':
        return t('shop.cardsBig.desc', { cards: SHOP.packs.chef_cards_big.cards });
      case 'rush_day':
        return t('shop.rushDay.desc', { rush: rush(SHOP.packs.rush_day.rush), multiplier: ADS.rushMultiplier });
      default:
        return t('shop.cash.desc', { money: formatNumber(SHOP.packs.cash_crate.money * base) });
    }
  }

  // One store call at a time.
  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await action();
    } finally {
      this.busy = false;
    }
    this.render();
  }

  render(): void {
    if (!this.active) return;
    const state = this.economy();
    const now = Date.now();
    this.tabButtons.specials.setButtonStyle(this.tab === 'specials' ? BUTTON_STYLES.primary : BUTTON_STYLES.disabled);
    this.tabButtons.packs.setButtonStyle(this.tab === 'packs' ? BUTTON_STYLES.primary : BUTTON_STYLES.disabled);
    const offer = franchiseOfferActive(state, now);
    let row = 0;
    for (const item of this.items) {
      const shown = item.tab === this.tab && (item.id !== 'franchise_kit' || offer);
      item.root.setVisible(shown);
      if (!shown) continue;
      item.root.setY(this.itemsTop + row * (ITEM.height + ITEM.gap) + ITEM.height / 2);
      row++;
      const owned = item.tab === 'specials' && state.purchases[item.id as OneTimeId];
      const look = owned ? 'owned' : item.id === 'franchise_kit' ? 'best' : 'normal';
      item.bg.setTexture(card(this.scene, `shop-item-${look}-${ITEM.height}`, ITEM.width, ITEM.height, ITEM_LOOKS[look]));
      (item.root.getByName('desc') as Phaser.GameObjects.Text).setText(this.description(item.id));
      item.countdown?.setText(t('shop.kit.ends', { time: countdownText(franchiseOfferSeconds(state, now)) }));
      const price = this.prices?.[item.id];
      if (owned) item.button.setLabel(`${t('shop.owned')} ✓`).setButtonStyle(BUTTON_STYLES.disabled, false);
      else if (this.prices === null) item.button.setLabel('…').setButtonStyle(BUTTON_STYLES.disabled, false);
      else if (!price) item.button.setLabel(t('shop.unavailable')).setButtonStyle(BUTTON_STYLES.disabled, false);
      else item.button.setLabel(price).setButtonStyle(BUTTON_STYLES.buy);
      // The cash crate shows its money amount under the coin, in the current city.
      item.amount?.setText(`+${formatNumber(SHOP.packs.cash_crate.money * payoutIncome(state))}`);
    }
  }
}
