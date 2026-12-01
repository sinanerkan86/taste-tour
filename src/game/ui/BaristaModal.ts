import Phaser from 'phaser';
import { t, type TranslationKey } from '../../i18n';
import { adIcon, adPolicy } from '../ads/AdService';
import { PALETTE } from '../config';
import { sparkle } from '../fx';
import { foamHeartTexture, latteCupTexture } from '../view/cafeArt';
import { BUTTON_STYLES, Button } from './Button';
import { createModalCard, modalText } from './modalCard';

const CARD_WIDTH = 860;
const CARD_HEIGHT = 1010;

// The Barista special was tapped: a big latte cup in the middle with a foam heart that blooms out of the
// coffee with sparkles, the payout, and the two ways to serve it (the plain tip, or an ad first for twice as
// much; with ads removed the double is free). It is a moment of charm, never a test: nothing can go wrong.
export class BaristaModal extends Phaser.GameObjects.Container {
  constructor(scene: Phaser.Scene, reward: string, depth: number, onServe: (doubled: boolean) => void) {
    super(scene, 0, 0);
    const card = createModalCard(scene, CARD_WIDTH, CARD_HEIGHT, t('barista.title'));
    const { cx, top } = card;
    const cupY = top + 330;
    const cup = scene.add.image(cx, cupY, latteCupTexture(scene)).setScale(1).setAngle(-6);
    const heart = scene.add.image(cx, cupY + 6, foamHeartTexture(scene)).setScale(0).setAlpha(0);
    const body = modalText(scene, card, CARD_WIDTH, top + 545, t((adPolicy.removed ? 'barista.bodyFree' : 'barista.body') as TranslationKey), 30, PALETTE.ink);
    const money = modalText(scene, card, CARD_WIDTH, top + 665, reward, 78, PALETTE.saffronDark, true);
    money.setX(cx + 36);
    const coin = scene.add.image(money.x - money.width / 2 - 46, money.y, 'coin').setScale(1.15);
    const children: Phaser.GameObjects.GameObject[] = [...card.objects, cup, heart, body, money, coin];

    const double = new Button(
      scene,
      cx,
      top + CARD_HEIGHT - (adPolicy.removed ? 100 : 200),
      520,
      110,
      () => {
        this.destroy();
        onServe(true);
      },
      adIcon(),
    );
    double.setLabel(t('barista.serveDouble')).setButtonStyle(BUTTON_STYLES.buy);
    children.push(double);
    if (!adPolicy.removed) {
      const plain = new Button(scene, cx, top + CARD_HEIGHT - 82, 400, 96, () => {
        this.destroy();
        onServe(false);
      });
      plain.setLabel(t('barista.serve')).setButtonStyle(BUTTON_STYLES.go);
      children.push(plain);
    }

    this.add(children);
    this.setDepth(depth);
    scene.add.existing(this);
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 200 });
    // The cup swings in, the foam heart blooms out of the coffee and pulses; sparkles around the cup.
    scene.tweens.add({ targets: cup, angle: 0, scale: { from: 0.6, to: 1.35 }, duration: 520, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: heart, alpha: 1, scale: { from: 0, to: 0.9 }, y: cupY - 6, duration: 600, delay: 380, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: heart, scale: 1.05, duration: 620, delay: 1000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: money, scale: { from: 0.6, to: 1 }, duration: 450, delay: 500, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: double, scale: { from: 1, to: 1.05 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 700 });
    for (let i = 0; i < 6; i++) {
      scene.time.delayedCall(380 + i * 140, () => this.active && sparkle(scene, cx + Phaser.Math.Between(-170, 170), cupY + Phaser.Math.Between(-110, 90), i % 2 === 0 ? 0xffe08a : 0xffffff, depth + 1));
    }
  }
}
