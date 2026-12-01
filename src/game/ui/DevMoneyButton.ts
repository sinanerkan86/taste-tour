// TEMP dev money button: remove before release (delete this file and its two lines in RestaurantScene).
import type Phaser from 'phaser';
import { RELEASE_ADS } from '../ads/adUnits';
import { floatingText } from '../fx';
import { Button } from './Button';

const MAGENTA = { face: 0xb02ad0, text: 0xffffff, stroke: 0x4a0f5c };

// A test-only pill under the stars pill that sets money to a huge amount. Only money changes: no earnings, reputation, stars or tasks.
export function addDevMoneyButton(
  scene: Phaser.Scene,
  economy: { money: number },
  depth: number,
  onFilled: () => void,
): void {
  if (RELEASE_ADS) return;
  const x = 115;
  const y = 178;
  const button = new Button(scene, x, y, 150, 44, () => {
    economy.money = Math.max(economy.money, 1e100);
    floatingText(scene, x + 40, y + 50, 'MAX $', 0xff7bff, 36);
    onFilled();
  });
  button.setButtonStyle(MAGENTA).setLabel('+$MAX').setDepth(depth);
}
