// TEMP dev money button: remove before release (delete this file and its two lines in RestaurantScene).
import Phaser from 'phaser';
import { RELEASE_ADS } from '../ads/adUnits';
import { floatingText } from '../fx';
import { Button } from './Button';

const MAGENTA = { face: 0xb02ad0, text: 0xffffff, stroke: 0x4a0f5c };
const GREEN = { face: 0x2aa84a, text: 0xffffff, stroke: 0x0f4a1c };
// Close to the largest double, with room left so adding income never overflows to Infinity.
const MAX_MONEY = 1e300;
const STORAGE_KEY = 'devInfiniteMoney';

// A test-only pill under the stars pill that toggles infinite money: while it is on, money is kept at MAX_MONEY every
// frame (also after a franchise or a restart). Only money changes: no earnings, reputation, stars or tasks.
export function addDevMoneyButton(
  scene: Phaser.Scene,
  economy: { money: number },
  depth: number,
  onFilled: () => void,
): void {
  if (RELEASE_ADS) return;
  const x = 115;
  const y = 178;
  let on = localStorage.getItem(STORAGE_KEY) === '1';
  const fill = () => {
    if (economy.money < MAX_MONEY) economy.money = MAX_MONEY;
  };
  const button = new Button(scene, x, y, 150, 44, () => {
    on = !on;
    localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
    show();
    if (on) {
      fill();
      floatingText(scene, x + 40, y + 50, 'MAX $', 0xff7bff, 36);
      onFilled();
    }
  });
  const show = () => button.setButtonStyle(on ? GREEN : MAGENTA).setLabel(on ? '$ ON' : '+$MAX');
  button.setDepth(depth);
  show();
  scene.events.on(Phaser.Scenes.Events.UPDATE, () => on && fill());
  if (on) fill();
}
