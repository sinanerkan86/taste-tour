import Phaser from 'phaser';
import { t, type TranslationKey } from '../../i18n';
import { adIcon, adPolicy } from '../ads/AdService';
import { PALETTE } from '../config';
import { BUTTON_STYLES, Button } from './Button';
import { createModalCard, modalText } from './modalCard';

const CARD_WIDTH = 860;
const CARD_HEIGHT = 760;

export interface CateringOffer {
  // The order's flavour ("wedding", "film", ...) and the payout in big letters (e.g. "+1.2M").
  flavor: string;
  reward: string;
}

// A catering order on the dispatch board was tapped: send the convoy for the plain payout, or watch a
// short ad first and get it doubled (like the VIP guest's offer, see AdOfferModal). With ads removed
// the doubled payout is simply free.
export class CateringModal extends Phaser.GameObjects.Container {
  constructor(scene: Phaser.Scene, offer: CateringOffer, depth: number, onCollect: (doubled: boolean) => void) {
    super(scene, 0, 0);
    const card = createModalCard(scene, CARD_WIDTH, CARD_HEIGHT, t('catering.title'));
    const { cx, top } = card;
    const name = t(`catering.${offer.flavor}` as TranslationKey);
    const body = modalText(scene, card, CARD_WIDTH, top + 225, t((adPolicy.removed ? 'catering.bodyFree' : 'catering.body') as TranslationKey, { name }), 32, PALETTE.ink);
    const reward = modalText(scene, card, CARD_WIDTH, top + 395, offer.reward, 96, PALETTE.saffronDark, true);
    reward.setX(cx + 40);
    const coin = scene.add.image(reward.x - reward.width / 2 - 50, reward.y, 'coin').setScale(1.3);
    const children: Phaser.GameObjects.GameObject[] = [...card.objects, body, reward, coin];

    // The doubled payout is the main button; the plain one sits below it (hidden when ads are removed,
    // because then the double is free).
    const double = new Button(
      scene,
      cx,
      top + CARD_HEIGHT - (adPolicy.removed ? 120 : 220),
      520,
      120,
      () => {
        this.destroy();
        onCollect(true);
      },
      adIcon(),
    );
    double.setLabel(t('catering.collectDouble')).setButtonStyle(BUTTON_STYLES.buy);
    children.push(double);
    if (!adPolicy.removed) {
      const plain = new Button(scene, cx, top + CARD_HEIGHT - 95, 400, 100, () => {
        this.destroy();
        onCollect(false);
      });
      plain.setLabel(t('catering.collect')).setButtonStyle(BUTTON_STYLES.go);
      children.push(plain);
    }

    this.add(children);
    this.setDepth(depth);
    scene.add.existing(this);
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 200 });
    scene.tweens.add({ targets: reward, scale: { from: 0.6, to: 1 }, duration: 450, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: double, scale: { from: 1, to: 1.05 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 500 });
  }
}
