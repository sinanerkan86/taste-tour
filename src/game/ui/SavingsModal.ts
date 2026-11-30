import Phaser from 'phaser';
import { SAVINGS_IDS, savingsCost, savingsMaxTier, type EconomyState, type SavingsId } from '../../core/economy';
import { formatNumber } from '../../core/format';
import { t, type TranslationKey } from '../../i18n';
import { PALETTE } from '../config';
import { BUTTON_STYLES, Button } from './Button';
import { energyIcon, staffPlanIcon, utilitiesIcon } from './icons';
import { createModalCard, modalText } from './modalCard';
import { UpgradeRow, savingsEffect } from './UpgradePanel';

const CARD_WIDTH = 1056;
const ROW_STEP = 96;
const INTRO_Y = 190;
const ROWS_TOP = 262;
const CARD_HEIGHT = ROWS_TOP + SAVINGS_IDS.length * ROW_STEP + 160;

// The savings tracks (energy, kitchen utilities, staff planning) in one dialog, opened from the Expand
// tab's "Savings" row. It holds the same rows the panel uses, one tier per tap.
export class SavingsModal extends Phaser.GameObjects.Container {
  private readonly rows: Record<SavingsId, UpgradeRow>;

  constructor(
    scene: Phaser.Scene,
    state: () => EconomyState,
    depth: number,
    private readonly onBuy: (id: SavingsId) => void,
    private readonly onClose: () => void,
  ) {
    super(scene, 0, 0);
    const card = createModalCard(scene, CARD_WIDTH, CARD_HEIGHT, t('row.savings'));
    const { cx, top } = card;
    const intro = modalText(scene, card, CARD_WIDTH, top + INTRO_Y, t('savings.intro'), 28, PALETTE.ink);
    this.rows = Object.fromEntries(SAVINGS_IDS.map((id, i) => [id, new UpgradeRow(scene, top + ROWS_TOP + ROW_STEP / 2 + i * ROW_STEP, () => this.onBuy(id))])) as Record<SavingsId, UpgradeRow>;
    const close = new Button(scene, cx, top + CARD_HEIGHT - 80, 380, 100, () => this.close());
    close.setLabel(t('settings.close')).setButtonStyle(BUTTON_STYLES.primary);
    this.add([...card.objects, intro, ...Object.values(this.rows), close]);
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

  pulse(id: SavingsId): void {
    this.rows[id].pulse();
  }

  // One tier per tap whatever the buy amount says.
  refresh(state: EconomyState): void {
    const icons: Record<SavingsId, string> = { energy: energyIcon(this.scene), utilities: utilitiesIcon(this.scene), staff: staffPlanIcon(this.scene) };
    for (const id of SAVINGS_IDS) {
      const tier = state.savings[id];
      const cost = savingsCost(state, id);
      const maxed = !Number.isFinite(cost);
      const current = tier > 0 ? t(`savings.${id}.${tier}` as TranslationKey) : t('savings.none');
      this.rows[id].render({
        title: t(`row.savings.${id}` as TranslationKey),
        level: t('row.level', { level: `${tier}/${savingsMaxTier(id)}` }),
        detail: `${current}  ·  ${savingsEffect(state, id)}`,
        buttonLabel: maxed ? t('lab.maxed') : formatNumber(cost),
        buttonIcon: !maxed,
        affordable: state.money >= cost,
        buyable: !maxed,
        highlight: false,
        icon: icons[id],
        locked: false,
      });
    }
  }
}
