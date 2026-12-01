import Phaser from 'phaser';
import {
  PARKING_WINGS,
  VALET,
  WING_IDS,
  canBuyValet,
  canBuyWing,
  hasWing,
  nextWing,
  valetCost,
  wingCost,
  type EconomyState,
  type WingId,
} from '../../core/economy';
import { formatNumber } from '../../core/format';
import { t, type TranslationKey } from '../../i18n';
import { PALETTE } from '../config';
import { BUTTON_STYLES, Button } from './Button';
import { valetIcon, wingLeftIcon, wingRightIcon } from './icons';
import { createModalCard, modalText } from './modalCard';
import { UpgradeRow } from './UpgradePanel';

const CARD_WIDTH = 1056;
const ROW_STEP = 96;
const INTRO_Y = 190;
const ROWS_TOP = 262;
const ROW_COUNT = 3;
const CARD_HEIGHT = ROWS_TOP + ROW_COUNT * ROW_STEP + 160;

// The parking extras in one dialog, opened from the Expand tab's Parking row: valet service and the two
// wings beside the lot (a shaded lot under trees on the left, an EV charging corner on the right). Each
// is bought once; the same rows the panel uses.
export class ParkingModal extends Phaser.GameObjects.Container {
  private readonly valetRow: UpgradeRow;
  private readonly wingRows: Record<WingId, UpgradeRow>;

  constructor(
    scene: Phaser.Scene,
    state: () => EconomyState,
    depth: number,
    private readonly onBuyValet: () => void,
    private readonly onBuyWing: (id: WingId) => void,
    private readonly onClose: () => void,
  ) {
    super(scene, 0, 0);
    const card = createModalCard(scene, CARD_WIDTH, CARD_HEIGHT, t('parking.title'));
    const { cx, top } = card;
    const intro = modalText(scene, card, CARD_WIDTH, top + INTRO_Y, t('parking.intro'), 28, PALETTE.ink);
    const y = (i: number) => top + ROWS_TOP + ROW_STEP / 2 + i * ROW_STEP;
    this.valetRow = new UpgradeRow(scene, y(0), () => this.onBuyValet());
    this.wingRows = {
      left: new UpgradeRow(scene, y(1), () => this.onBuyWing('left')),
      right: new UpgradeRow(scene, y(2), () => this.onBuyWing('right')),
    };
    const close = new Button(scene, cx, top + CARD_HEIGHT - 80, 380, 100, () => this.close());
    close.setLabel(t('settings.close')).setButtonStyle(BUTTON_STYLES.primary);
    this.add([...card.objects, intro, this.valetRow, ...Object.values(this.wingRows), close]);
    this.setDepth(depth);
    scene.add.existing(this);
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 180 });
    this.refresh(state());
  }

  close(): void {
    this.onClose();
    this.destroy();
  }

  pulseValet(): void {
    this.valetRow.pulse();
  }

  pulseWing(id: WingId): void {
    this.wingRows[id].pulse();
  }

  refresh(state: EconomyState): void {
    const rate = Math.round((VALET.rateMultiplier - 1) * 100);
    const open = canBuyValet(state);
    const price = valetCost(state);
    this.valetRow.render({
      title: t('row.valet'),
      level: '',
      detail: state.valet ? t('row.valetOwned', { rate }) : open ? t('row.valetOffer', { rate }) : t('row.valetLocked', { level: VALET.minParkingLevel }),
      buttonLabel: state.valet ? t('row.owned') : formatNumber(price),
      buttonIcon: !state.valet,
      affordable: open && state.money >= price,
      buyable: open,
      highlight: false,
      icon: valetIcon(this.scene),
      locked: !state.valet && !open,
    });
    const icons: Record<WingId, string> = { left: wingLeftIcon(this.scene), right: wingRightIcon(this.scene) };
    for (const id of WING_IDS) {
      const wing = PARKING_WINGS[id];
      const owned = hasWing(state, id);
      const can = canBuyWing(state, id);
      const cost = wingCost(state, id);
      const params = { rate: Math.round(wing.rateBonus * 100), bill: Math.round(wing.extraBillBonus * 100) };
      const offer = (id === 'left' ? 'row.wingLeftOffer' : 'row.wingRightOffer') as TranslationKey;
      let detail: string;
      if (owned) detail = t('row.wingOwned', params);
      else if (nextWing(state) !== id) detail = t('row.wingFirst');
      else if (!can) detail = t('row.wingLocked', { level: wing.minParkingLevel });
      else detail = t(offer, params);
      this.wingRows[id].render({
        title: t((id === 'left' ? 'row.wingLeft' : 'row.wingRight') as TranslationKey),
        level: '',
        detail,
        buttonLabel: owned ? t('row.owned') : formatNumber(cost),
        buttonIcon: !owned,
        affordable: can && state.money >= cost,
        buyable: can,
        highlight: false,
        icon: icons[id],
        locked: !owned && !can,
      });
    }
  }
}
