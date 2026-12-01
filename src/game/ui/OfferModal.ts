import Phaser from 'phaser';
import { ADS, SHOP, franchiseOfferSeconds, kitValueMultiplier, payoutIncome, type EconomyState } from '../../core/economy';
import { formatNumber } from '../../core/format';
import { t, tDurationShort } from '../../i18n';
import { PALETTE } from '../config';
import { sparkle } from '../fx';
import { ART_RES } from '../view/paint';
import { BUTTON_STYLES, Button } from './Button';
import { chefCardIcon, giftIcon } from './icons';
import { createModalCard, modalText } from './modalCard';
import { countdownText, rushClockIcon } from './ShopModal';
import { outlined, plain } from './style';

const CARD_WIDTH = 860;
const CARD_HEIGHT = 1010;

// The limited franchise kit offer, shown once after the first franchise (once the perk is picked and nothing else is up): the
// kit with what it holds, the time left, the price from the store, and Buy / Later. After "Later" the shop button carries a timer.
export class OfferModal extends Phaser.GameObjects.Container {
  private readonly bodyText: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    private readonly economy: () => EconomyState,
    price: Promise<string | undefined>,
    depth: number,
    onBuy: () => void,
    onLater: () => void,
  ) {
    super(scene, 0, 0);
    const card = createModalCard(scene, CARD_WIDTH, CARD_HEIGHT, t('shop.offer.title'));
    const { cx, top } = card;
    const state = economy();
    const base = payoutIncome(state);
    const gift = scene.add.image(cx, top + 270, giftIcon(scene)).setScale(4.2 / ART_RES);
    this.bodyText = modalText(scene, card, CARD_WIDTH, top + 480, '', 30, PALETTE.ink);
    // What the kit holds, as three little stacks with their amounts.
    const stacks: { icon: Phaser.GameObjects.Image; text: Phaser.GameObjects.Text }[] = [
      { icon: scene.add.image(cx - 250, top + 600, chefCardIcon(scene)).setScale(1.7 / ART_RES).setAngle(-8), text: scene.add.text(cx - 250, top + 690, `x${SHOP.franchiseKit.cards}`, outlined(44, { color: 0xffe066, stroke: 0x8a4a00 })).setOrigin(0.5) },
      { icon: scene.add.image(cx, top + 600, rushClockIcon(scene)).setScale(1.2 / ART_RES), text: scene.add.text(cx, top + 690, `${tDurationShort(SHOP.franchiseKit.rush)} ${ADS.rushMultiplier}x`, outlined(40, { color: 0xffe066, stroke: 0x8a4a00 })).setOrigin(0.5) },
      { icon: scene.add.image(cx + 250, top + 600, 'coin').setScale(1.9), text: scene.add.text(cx + 250, top + 690, `+${formatNumber(SHOP.franchiseKit.money * base)}`, outlined(40, { color: 0xffe066, stroke: 0x8a4a00 })).setOrigin(0.5) },
    ];
    const badge = scene.add.container(cx + 240, top + 150, [
      scene.add.text(0, 0, t('shop.kit.value', { value: kitValueMultiplier() }), { ...outlined(32), backgroundColor: '#e8463a', padding: { x: 16, y: 8 } }).setOrigin(0.5),
    ]);
    const buy = new Button(scene, cx, top + CARD_HEIGHT - 200, 520, 110, () => {
      this.destroy();
      onBuy();
    });
    buy.sound = 'buy';
    buy.setLabel('…').setButtonStyle(BUTTON_STYLES.disabled, false);
    void price.then((value) => {
      if (!this.active) return;
      if (value) buy.setLabel(value).setButtonStyle(BUTTON_STYLES.buy);
      else buy.setLabel(t('shop.unavailable')).setButtonStyle(BUTTON_STYLES.disabled, false);
    });
    const later = new Button(scene, cx, top + CARD_HEIGHT - 82, 400, 96, () => {
      this.destroy();
      onLater();
    });
    later.setLabel(t('shop.later')).setButtonStyle(BUTTON_STYLES.go);
    const hint = scene.add.text(cx, top + 800, '', plain(26, 0xc0392b, true)).setOrigin(0.5);
    hint.setName('hint');
    this.add([...card.objects, gift, this.bodyText, ...stacks.flatMap((s) => [s.icon, s.text]), badge, hint, buy, later]);
    this.setDepth(depth);
    scene.add.existing(this);
    this.refreshTime();
    const ticker = scene.time.addEvent({ delay: 1000, loop: true, callback: () => this.refreshTime() });
    this.once(Phaser.GameObjects.Events.DESTROY, () => ticker.remove());
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 200 });
    scene.tweens.add({ targets: gift, scale: gift.scale * 1.08, angle: 3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: badge, scale: 1.12, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: buy, scale: { from: 1, to: 1.05 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 500 });
    stacks.forEach((stack, i) => {
      const scale = stack.icon.scale;
      stack.icon.setScale(0);
      scene.tweens.add({ targets: stack.icon, scale, duration: 420, delay: 300 + i * 160, ease: 'Back.easeOut' });
    });
    for (let i = 0; i < 5; i++) {
      scene.time.delayedCall(300 + i * 150, () => this.active && sparkle(scene, cx + Phaser.Math.Between(-180, 180), top + 270 + Phaser.Math.Between(-90, 90), i % 2 === 0 ? 0xffe08a : 0xffffff, depth + 1));
    }
  }

  private refreshTime(): void {
    if (!this.active) return;
    const left = franchiseOfferSeconds(this.economy(), Date.now());
    this.bodyText.setText(t('shop.offer.body', { time: countdownText(left) }));
    (this.getByName('hint') as Phaser.GameObjects.Text).setText(t('shop.kit.ribbon'));
  }
}
