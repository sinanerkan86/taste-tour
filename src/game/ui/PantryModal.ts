import Phaser from 'phaser';
import {
  PANTRY,
  autoOrderActive,
  canAutoOrder,
  canAdRestock,
  canRestock,
  cityConfig,
  farmFreshBonus,
  nextSupplier,
  pantryCapacity,
  pantryDrainSlowdown,
  pantryTimeLeft,
  pantryShare,
  restockCost,
  supplierOf,
  supplierUpgradeCost,
  type EconomyState,
} from '../../core/economy';
import { formatNumber } from '../../core/format';
import { t, tDurationShort, type TranslationKey } from '../../i18n';
import { adIcon } from '../ads/AdService';
import { PALETTE } from '../config';
import { ART_RES } from '../view/paint';
import { BUTTON_STYLES, Button } from './Button';
import { pantryIcon } from './icons';
import { createModalCard } from './modalCard';
import { card, plain, wrapStyle } from './style';

const CARD_WIDTH = 960;
const CARD_HEIGHT = 1340;
const PANEL = { width: 880 };
const BAR = { width: 400, height: 26 };
const BUTTON = { width: 250, height: 90 };

const LOOKS = {
  normal: { top: 0xffffff, bottom: 0xfff0d6, border: 0xe6c49a, radius: 28 },
  fresh: { top: 0xf6fbef, bottom: 0xdcebcf, border: 0x8cc46e, radius: 28 },
};

export interface PantryActions {
  // Each returns whether it did something (the scene celebrates and saves).
  restock(): void;
  // The ad button: fills the pantry for free (the scene plays the ad).
  adRestock(): void;
  upgrade(): void;
  toggleAuto(): void;
}

// The pantry dialog: stock, restocking, the supplier ladder, the auto-order switch and a line
// about the fresh ingredients of the city's cuisine.
export class PantryModal extends Phaser.GameObjects.Container {
  private readonly stockText: Phaser.GameObjects.Text;
  private readonly stockBar: Phaser.GameObjects.Graphics;
  private readonly effectText: Phaser.GameObjects.Text;
  private readonly farmText: Phaser.GameObjects.Text;
  private readonly restockButton: Button;
  private readonly adRestockButton: Button;
  private readonly stockY: number;
  private readonly supplierText: Phaser.GameObjects.Text;
  private readonly supplierDetail: Phaser.GameObjects.Text;
  private readonly nextText: Phaser.GameObjects.Text;
  private readonly upgradeButton: Button;
  private readonly autoBg: Phaser.GameObjects.Image;
  private readonly autoTitle: Phaser.GameObjects.Text;
  private readonly autoInfo: Phaser.GameObjects.Text;
  private readonly autoButton: Button;
  private readonly freshText: Phaser.GameObjects.Text;
  private readonly autoLeft: number;
  private readonly autoTop: number;
  private readonly barX: number;
  private readonly barY: number;

  constructor(
    scene: Phaser.Scene,
    private readonly economy: () => EconomyState,
    private readonly actions: PantryActions,
    depth: number,
  ) {
    super(scene, 0, 0);
    const modal = createModalCard(scene, CARD_WIDTH, CARD_HEIGHT, t('pantry.title'));
    const { cx, top } = modal;
    const left = cx - PANEL.width / 2;
    const children: Phaser.GameObjects.GameObject[] = [...modal.objects];

    const info = scene.add
      .text(cx, top + 160, t('pantry.info', { bonus: Math.round(PANTRY.freshBonus * 100) }), {
        ...plain(28, PALETTE.muted),
        align: 'center',
        wordWrap: wrapStyle(PANEL.width - 40),
        lineSpacing: 4,
      })
      .setOrigin(0.5, 0);
    children.push(info);

    // Stock card.
    const stockY = top + 340;
    children.push(scene.add.image(cx, stockY + 90, card(scene, 'pantry-stock', PANEL.width, 210, LOOKS.fresh)).setScale(1 / ART_RES));
    children.push(scene.add.image(left + 90, stockY + 85, pantryIcon(scene)).setScale(1.5 / ART_RES));
    this.stockText = scene.add.text(left + 175, stockY + 20, '', plain(34, PALETTE.ink, true)).setOrigin(0, 0);
    this.barX = left + 175;
    this.barY = stockY + 78;
    this.stockBar = scene.add.graphics();
    this.effectText = scene.add.text(left + 175, stockY + 118, '', { ...plain(26, PALETTE.muted), wordWrap: wrapStyle(BAR.width + 40) }).setOrigin(0, 0);
    this.restockButton = new Button(scene, left + PANEL.width - BUTTON.width / 2 - 24, stockY + 90, BUTTON.width, BUTTON.height, () => this.actions.restock(), 'coin');
    this.restockButton.sound = 'buy';
    this.stockY = stockY;
    // The free restock for an ad sits under the paid one; the two share the stock card's right side while it is on offer.
    this.adRestockButton = new Button(scene, left + PANEL.width - BUTTON.width / 2 - 24, stockY + 150, BUTTON.width, 70, () => this.actions.adRestock(), adIcon());
    this.adRestockButton.setButtonStyle(BUTTON_STYLES.toggle, true).setVisible(false);
    // The urban farm's share of the fresh bonus, in the gap under the stock card (shown once the farm is open).
    this.farmText = scene.add.text(cx, stockY + 218, '', plain(26, PALETTE.success, true)).setOrigin(0.5);
    children.push(this.stockText, this.stockBar, this.effectText, this.restockButton, this.adRestockButton, this.farmText);

    // Supplier card.
    const supplierY = top + 580;
    children.push(scene.add.image(cx, supplierY + 130, card(scene, 'pantry-supplier', PANEL.width, 260, LOOKS.normal)).setScale(1 / ART_RES));
    children.push(scene.add.text(left + 36, supplierY + 20, t('pantry.supplier'), plain(24, PALETTE.muted, true)).setOrigin(0, 0));
    this.supplierText = scene.add.text(left + 36, supplierY + 52, '', plain(40, PALETTE.ink, true)).setOrigin(0, 0);
    this.supplierDetail = scene.add.text(left + 36, supplierY + 102, '', { ...plain(26, PALETTE.muted), wordWrap: wrapStyle(PANEL.width - 72) }).setOrigin(0, 0);
    this.nextText = scene.add.text(left + 36, supplierY + 190, '', { ...plain(28, PALETTE.ink, true), wordWrap: wrapStyle(PANEL.width - BUTTON.width - 110) }).setOrigin(0, 0.5);
    this.upgradeButton = new Button(scene, left + PANEL.width - BUTTON.width / 2 - 24, supplierY + 190, BUTTON.width, BUTTON.height, () => this.actions.upgrade(), 'coin');
    this.upgradeButton.sound = 'buy';
    children.push(this.supplierText, this.supplierDetail, this.nextText, this.upgradeButton);

    // What is fresh in this city.
    const freshY = top + 880;
    children.push(scene.add.image(cx, freshY + 70, card(scene, 'pantry-fresh', PANEL.width, 140, LOOKS.normal)).setScale(1 / ART_RES));
    this.freshText = scene.add
      .text(cx, freshY + 70, '', { ...plain(28, PALETTE.ink), align: 'center', wordWrap: wrapStyle(PANEL.width - 70), lineSpacing: 6 })
      .setOrigin(0.5);
    children.push(this.freshText);

    // Auto-order (only with the top supplier).
    const autoY = top + 1050;
    this.autoLeft = left + 36;
    this.autoTop = autoY;
    this.autoBg = scene.add.image(cx, autoY + 50, card(scene, 'pantry-auto', PANEL.width, 120, LOOKS.fresh)).setScale(1 / ART_RES);
    this.autoTitle = scene.add.text(left + 36, autoY + 26, t('pantry.autoOrder'), { ...plain(30, PALETTE.ink, true), wordWrap: wrapStyle(PANEL.width - 90) }).setOrigin(0, 0.5);
    this.autoInfo = scene.add.text(left + 36, autoY + 72, '', { ...plain(22, PALETTE.muted), wordWrap: wrapStyle(PANEL.width - 260) }).setOrigin(0, 0.5);
    this.autoButton = new Button(scene, left + PANEL.width - 90 - 24, autoY + 50, 180, 80, () => this.actions.toggleAuto());
    children.push(this.autoBg, this.autoTitle, this.autoInfo, this.autoButton);

    const close = new Button(scene, cx, top + CARD_HEIGHT - 80, 320, 90, () => this.destroy());
    close.setLabel(t('settings.close')).setButtonStyle(BUTTON_STYLES.primary);
    children.push(close);

    this.add(children);
    this.setDepth(depth);
    scene.add.existing(this);
    this.render();
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 200 });
  }

  render(): void {
    if (!this.active) return;
    const state = this.economy();
    const auto = autoOrderActive(state);
    const share = auto ? 1 : pantryShare(state);

    this.stockText.setText(t('pantry.stock', { time: tDurationShort(Math.ceil(pantryTimeLeft(state))), total: tDurationShort(pantryCapacity(state) * pantryDrainSlowdown(state)) }));
    this.stockBar.clear();
    this.stockBar.fillStyle(0x000000, 0.14).fillRoundedRect(this.barX, this.barY, BAR.width, BAR.height, 8);
    const color = share > 0.25 ? 0x4a8c3a : share > 0 ? 0xe0a100 : 0xc0392b;
    if (share > 0) this.stockBar.fillStyle(color, 1).fillRoundedRect(this.barX, this.barY, Math.max(BAR.height, BAR.width * share), BAR.height, 8);
    const farmBonus = Math.round(farmFreshBonus(state) * 100);
    const bonus = Math.round(PANTRY.freshBonus * 100) + farmBonus;
    this.farmText.setText(farmBonus > 0 ? t('pantry.farmBonus', { bonus: farmBonus }) : '').setVisible(farmBonus > 0);
    this.effectText.setText(share > 0 || auto ? t('pantry.bonus', { bonus }) : t('pantry.empty'));

    const can = canRestock(state);
    const cost = restockCost(state);
    this.restockButton.setLabel(!can ? t('pantry.full') : cost <= 0 ? t('pantry.free') : formatNumber(cost), can && cost > 0);
    this.restockButton.setButtonStyle(can && state.money >= cost ? BUTTON_STYLES.buy : BUTTON_STYLES.disabled, can && state.money >= cost);
    const adOffer = canAdRestock(state);
    this.adRestockButton.setVisible(adOffer);
    if (adOffer) this.adRestockButton.setLabel(t('pantry.freeRestock'), adIcon() !== undefined);
    this.restockButton.y = this.stockY + (adOffer ? 48 : 90);

    const supplier = supplierOf(state);
    this.supplierText.setText(t(`supplier.${state.pantry.supplier}` as TranslationKey));
    const details = [t('pantry.holds', { time: tDurationShort(supplier.capacitySeconds) })];
    if (supplier.discount > 0) details.push(t('pantry.discount', { percent: Math.round(supplier.discount * 100) }));
    this.supplierDetail.setText(details.join('  ·  '));
    const next = nextSupplier(state);
    if (next) {
      const nextDetails = [t('pantry.holds', { time: tDurationShort(next.capacitySeconds) })];
      if (next.discount > 0) nextDetails.push(t('pantry.discount', { percent: Math.round(next.discount * 100) }));
      this.nextText.setText(`${t('pantry.next', { name: t(`supplier.${state.pantry.supplier + 1}` as TranslationKey) })}\n${nextDetails.join('  ·  ')}`);
      const price = supplierUpgradeCost(state);
      this.upgradeButton.setVisible(true).setLabel(formatNumber(price), true);
      this.upgradeButton.setButtonStyle(state.money >= price ? BUTTON_STYLES.buy : BUTTON_STYLES.disabled, state.money >= price);
    } else {
      this.nextText.setText(t('pantry.bestSupplier'));
      this.upgradeButton.setVisible(false);
    }

    const city = cityConfig(state.city);
    const names = [1, 2, 3].map((n) => t(`ingredient.${city.id}.${n}` as TranslationKey));
    this.freshText.setText(`${t('pantry.fresh', { city: t(`city.${city.id}` as TranslationKey) })}\n${names.join('  ·  ')}`);

    // Auto-order: a switch at the top tier, a short locked line before it.
    const unlocked = canAutoOrder(state);
    this.autoButton.setVisible(unlocked);
    this.autoBg.setY(this.autoTop + (unlocked ? 50 : 35));
    this.autoBg.setTexture(card(this.scene, unlocked ? 'pantry-auto' : 'pantry-auto-locked', PANEL.width, unlocked ? 120 : 90, unlocked ? LOOKS.fresh : LOOKS.normal));
    if (unlocked) {
      this.autoTitle.setText(t('pantry.autoOrder')).setPosition(this.autoLeft, this.autoTop + 26).setAlpha(1);
      this.autoInfo.setText(t('pantry.autoOrderInfo')).setVisible(true);
      this.autoButton.setLabel(state.pantry.autoOrder ? t('settings.on') : t('settings.off'));
      this.autoButton.setButtonStyle(state.pantry.autoOrder ? BUTTON_STYLES.buy : BUTTON_STYLES.disabled, false);
    } else {
      this.autoTitle.setText(t('pantry.autoLocked', { name: t('supplier.4' as TranslationKey) })).setPosition(this.autoLeft, this.autoTop + 35).setAlpha(0.7);
      this.autoInfo.setVisible(false);
    }
  }
}
