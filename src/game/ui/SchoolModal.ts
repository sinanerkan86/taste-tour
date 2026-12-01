import Phaser from 'phaser';
import { t, type TranslationKey } from '../../i18n';
import { adIcon, adPolicy } from '../ads/AdService';
import { PALETTE } from '../config';
import { sparkle } from '../fx';
import { ART_RES } from '../view/paint';
import { capBubbleTexture } from '../view/schoolArt';
import { BUTTON_STYLES, Button } from './Button';
import { chefCardIcon } from './icons';
import { createModalCard, modalText } from './modalCard';

const CARD_WIDTH = 860;
const CARD_HEIGHT = 1010;

// A class has graduated and the school was tapped: a big mortarboard in the middle, the chef cards the graduates bring (the
// same card as in the chef collection) and the two ways to collect them (plain, or an ad first for twice as many; with ads
// removed the double is free). A moment of charm, never a test.
export class SchoolModal extends Phaser.GameObjects.Container {
  constructor(scene: Phaser.Scene, cards: number, depth: number, onCollect: (doubled: boolean) => void) {
    super(scene, 0, 0);
    const card = createModalCard(scene, CARD_WIDTH, CARD_HEIGHT, t('school.title'));
    const { cx, top } = card;
    const capY = top + 270;
    const cap = scene.add.image(cx, capY, capBubbleTexture(scene)).setScale(0.9 / ART_RES * 2 * 0.9).setAngle(-8);
    const body = modalText(scene, card, CARD_WIDTH, top + 470, t((adPolicy.removed ? 'school.bodyFree' : 'school.body') as TranslationKey), 30, PALETTE.ink);
    // The cards fan out in a row under the text, as many as the class brings (doubled when the free double applies).
    const shown = adPolicy.removed ? cards * 2 : cards;
    const row: Phaser.GameObjects.Image[] = [];
    const gap = Math.min(96, 560 / Math.max(1, shown));
    for (let i = 0; i < shown; i++) {
      const x = cx + (i - (shown - 1) / 2) * gap;
      row.push(scene.add.image(x, top + 585, chefCardIcon(scene)).setScale(1.3).setAngle((i - (shown - 1) / 2) * 7));
    }
    const count = modalText(scene, card, CARD_WIDTH, top + 700, t('school.cards', { cards: shown }), 54, PALETTE.saffronDark, true);
    const children: Phaser.GameObjects.GameObject[] = [...card.objects, cap, body, ...row, count];

    const double = new Button(
      scene,
      cx,
      top + CARD_HEIGHT - (adPolicy.removed ? 100 : 200),
      520,
      110,
      () => {
        this.destroy();
        onCollect(true);
      },
      adIcon(),
    );
    double.setLabel(t(adPolicy.removed ? 'school.collect' : 'school.collectDouble')).setButtonStyle(BUTTON_STYLES.buy);
    children.push(double);
    if (!adPolicy.removed) {
      const plain = new Button(scene, cx, top + CARD_HEIGHT - 82, 400, 96, () => {
        this.destroy();
        onCollect(false);
      });
      plain.setLabel(t('school.collect')).setButtonStyle(BUTTON_STYLES.go);
      children.push(plain);
    }

    this.add(children);
    this.setDepth(depth);
    scene.add.existing(this);
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 200 });
    // The cap swings in and tosses; the cards pop one after another; sparkles around the cap.
    scene.tweens.add({ targets: cap, angle: 0, scale: { from: 0.4, to: 0.9 / ART_RES * 2 * 1.5 }, duration: 520, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: cap, y: capY - 14, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 600 });
    row.forEach((image, i) => {
      const scale = image.scale;
      image.setScale(0);
      scene.tweens.add({ targets: image, scale, duration: 420, delay: 450 + i * 130, ease: 'Back.easeOut' });
    });
    scene.tweens.add({ targets: count, scale: { from: 0.6, to: 1 }, duration: 450, delay: 600, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: double, scale: { from: 1, to: 1.05 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 700 });
    for (let i = 0; i < 6; i++) {
      scene.time.delayedCall(380 + i * 140, () => this.active && sparkle(scene, cx + Phaser.Math.Between(-190, 190), capY + Phaser.Math.Between(-120, 100), i % 2 === 0 ? 0xffe08a : 0xffffff, depth + 1));
    }
  }
}
