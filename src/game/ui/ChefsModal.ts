import Phaser from 'phaser';
import {
  ADS,
  CHEF_IDS,
  FIRST_CHEF_IDS,
  SECOND_CHEF_IDS,
  canLevelUpChef,
  canUseChefCardAd,
  cardsForNextLevel,
  chefLock,
  chefMaxLevel,
  cityConfig,
  dutyKitchenBonus,
  type ChefId,
  type EconomyState,
} from '../../core/economy';
import { t, tDurationShort, type TranslationKey } from '../../i18n';
import { adIcon } from '../ads/AdService';
import { GAME_WIDTH, PALETTE, toCss } from '../config';
import { audio } from '../audio';
import { confetti, floatingText, sparkle } from '../fx';
import { CHEF_LOOKS } from '../view/chefLooks';
import { ART_RES } from '../view/paint';
import { Person } from '../view/Person';
import { BUTTON_STYLES, Button, TAP_SLOP } from './Button';
import { chefCardIcon } from './icons';
import { createModalCard, modalText } from './modalCard';
import { chefName, chefSkillText } from './progressText';
import { card, counterPill, outlined, plain, wrapStyle } from './style';

const CARD_WIDTH = 980;
const CARD_HEIGHT = 1500;
// One row per city: its name, then the city's two chefs side by side.
const TILE = { width: 452, height: 304, gap: 12 };
const ROW_LABEL = 46;
const ROW_HEIGHT = ROW_LABEL + TILE.height + 22;
// The card pool counter under the info text, then the scrolling list of cities.
const POOL = { y: 248, width: 480, height: 64, shift: 190 };
const CARD_AD = { width: 250, height: 64 };
const LIST_TOP = 300;
const LIST_BOTTOM = CARD_HEIGHT - 150;
const TEXT_X = 186;
// The buttons row inside a tile: level up on the right, put on duty under the portrait.
const BUTTON_Y = 266;
const BUTTON = { width: 250, height: 58 };
const DUTY_BUTTON = { x: 92, width: 164, height: 54 };
const SILHOUETTE = 0x3a2c3c;
const SCROLL_FRICTION = 5;
const SCROLL_STOP_SPEED = 10;

const TILE_LOOKS = {
  locked: { top: 0xeee6dc, bottom: 0xd9cfc2, border: 0xbfb2a2, radius: 26 },
  open: { top: 0xffffff, bottom: 0xfff0d6, border: 0xe6c49a, radius: 26 },
  ready: { top: 0xf4ffe8, bottom: 0xd8f2c0, border: 0x5cc23a, radius: 26, borderWidth: 6 },
  recruited: { top: 0xfffbea, bottom: 0xffe7a8, border: 0xf0a020, radius: 26 },
  duty: { top: 0xfffbea, bottom: 0xffe7a8, border: 0xd9a52b, radius: 26, borderWidth: 7 },
};

interface ChefTile {
  id: ChefId;
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Graphics;
  person: Person;
  // Whether the portrait is drawn as a dark silhouette right now.
  dark: boolean;
  name: Phaser.GameObjects.Text;
  city: Phaser.GameObjects.Text;
  stars: Phaser.GameObjects.Image[];
  skill: Phaser.GameObjects.Text;
  button: Button;
  max: Phaser.GameObjects.Text;
  dutyButton: Button;
  dutyTag: Phaser.GameObjects.Container;
}

// Darkens every part of a character (a chef who cannot be recruited yet).
function silhouette(object: Phaser.GameObjects.GameObject): void {
  if (object instanceof Phaser.GameObjects.Container) object.each((child: Phaser.GameObjects.GameObject) => silhouette(child));
  else if (object instanceof Phaser.GameObjects.Image) object.setTint(SILHOUETTE);
}

// The chef collection: the shared pool of chef cards on top, then a scrolling list with one row per city and its two chefs
// side by side: their skill, level, a button that spends cards on them and one that puts a recruited chef on duty.
export class ChefsModal extends Phaser.GameObjects.Container {
  private readonly tiles: ChefTile[] = [];
  private readonly poolText: Phaser.GameObjects.Text;
  private readonly cardAdButton: Button;
  private readonly fxDepth: number;
  // The rows live in one container that moves up as the list scrolls; a mask clips it to the list's band.
  private readonly rowsBox: Phaser.GameObjects.Container;
  private readonly listMask: Phaser.GameObjects.Graphics;
  private readonly scrollBar: Phaser.GameObjects.Graphics;
  private readonly top: number;
  private scroll = 0;
  private scrollSpeed = 0;
  private readonly maxScroll: number;
  private drag: { id: number; startY: number; startScroll: number; moved: boolean; lastY: number; lastTime: number } | null = null;

  constructor(
    scene: Phaser.Scene,
    private readonly economy: () => EconomyState,
    // Spends the cards for the chef's next level; returns whether it worked.
    private readonly onLevelUp: (id: ChefId) => boolean,
    // Puts a recruited chef on duty in the kitchen; returns whether it changed.
    private readonly onDuty: (id: ChefId) => boolean,
    // The free chef card ad (the scene plays the ad and grants the card).
    private readonly onCardAd: () => void,
    depth: number,
  ) {
    super(scene, 0, 0);
    this.fxDepth = depth + 10;
    const modal = createModalCard(scene, CARD_WIDTH, CARD_HEIGHT, t('chefs.title'));
    const { cx, top } = modal;
    this.top = top;
    const children: Phaser.GameObjects.GameObject[] = [...modal.objects];
    children.push(modalText(scene, modal, CARD_WIDTH, top + 172, t('chefs.info'), 26, PALETTE.muted));

    // How many cards there are to spend.
    const poolY = top + POOL.y;
    // The pill sits left of centre to leave room for the free card ad button on its right.
    const poolX = cx - POOL.shift;
    const pill = scene.add.image(poolX, poolY, counterPill(scene, POOL.width, POOL.height)).setScale(1 / ART_RES);
    const poolIcon = scene.add.image(poolX - POOL.width / 2 + 10, poolY - 2, chefCardIcon(scene)).setScale(0.9 / ART_RES);
    this.poolText = scene.add.text(poolX + 16, poolY - 2, '', outlined(34)).setOrigin(0.5);
    this.cardAdButton = new Button(scene, poolX + POOL.width / 2 + 24 + CARD_AD.width / 2, poolY, CARD_AD.width, CARD_AD.height, () => this.pressCardAd(), adIcon());
    children.push(pill, poolIcon, this.poolText, this.cardAdButton);

    // One row per city: the first chef on the left, the second on the right.
    const gridWidth = 2 * TILE.width + TILE.gap;
    this.rowsBox = scene.add.container(0, 0);
    FIRST_CHEF_IDS.forEach((firstId, i) => {
      const y = top + LIST_TOP + i * ROW_HEIGHT;
      const label = scene.add.text(cx - gridWidth / 2 + 8, y + 6, '', plain(26, PALETTE.muted, true)).setOrigin(0, 0);
      label.setText(t(`city.${cityConfig(i).id}` as TranslationKey).toUpperCase());
      const rule = scene.add.graphics();
      rule.lineStyle(3, 0xd8c3a0, 0.8).lineBetween(label.x + label.width + 16, y + 21, cx + gridWidth / 2 - 8, y + 21);
      const items: Phaser.GameObjects.GameObject[] = [label, rule];
      [firstId, SECOND_CHEF_IDS[i]].forEach((id, side) => {
        const tile = this.createTile(scene, cx - gridWidth / 2 + side * (TILE.width + TILE.gap), y + ROW_LABEL, id);
        this.tiles.push(tile);
        items.push(tile.container);
      });
      this.rowsBox.add(items);
    });
    children.push(this.rowsBox);

    this.maxScroll = Math.max(0, FIRST_CHEF_IDS.length * ROW_HEIGHT - (LIST_BOTTOM - LIST_TOP));
    this.listMask = scene.make.graphics({}, false);
    this.listMask.fillStyle(0xffffff, 1).fillRect(cx - CARD_WIDTH / 2 + 16, top + LIST_TOP - 4, CARD_WIDTH - 32, LIST_BOTTOM - LIST_TOP + 8);
    this.rowsBox.setMask(this.listMask.createGeometryMask());
    this.scrollBar = scene.add.graphics();
    children.push(this.scrollBar);

    const close = new Button(scene, cx, top + CARD_HEIGHT - 76, 320, 90, () => this.destroy());
    close.setLabel(t('settings.close')).setButtonStyle(BUTTON_STYLES.primary);
    children.push(close);

    this.add(children);
    this.setDepth(depth);
    scene.add.existing(this);
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.pressList, this);
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.dragList, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.releaseList, this);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tickList, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.pressList, this);
      scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.dragList, this);
      scene.input.off(Phaser.Input.Events.POINTER_UP, this.releaseList, this);
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.tickList, this);
      this.listMask.destroy();
    });
    this.render();
    this.layoutList();
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 200 });
  }

  private createPerson(scene: Phaser.Scene, id: ChefId, dark: boolean): Person {
    const person = new Person(scene, 92, 206, 'chef', CHEF_LOOKS[id]);
    person.setStyle(3);
    person.setScale(1.05).setDepth(0);
    if (dark) silhouette(person);
    return person;
  }

  private createTile(scene: Phaser.Scene, x: number, y: number, id: ChefId): ChefTile {
    const bg = scene.add.image(TILE.width / 2, TILE.height / 2, '__DEFAULT').setScale(1 / ART_RES);
    // A soft spotlight behind the chef in their neckerchief color.
    const glow = scene.add.graphics();
    glow.fillStyle(CHEF_LOOKS[id].scarf ?? PALETTE.saffron, 0.22).fillCircle(92, 104, 76);
    glow.fillStyle(0x3a2618, 0.18).fillEllipse(92, 204, 110, 22);
    const person = this.createPerson(scene, id, true);
    const name = scene.add.text(TEXT_X, 18, chefName(id), plain(32, PALETTE.ink, true)).setOrigin(0, 0);
    name.setScale(Math.min(1, (TILE.width - TEXT_X - 20) / name.width));
    const city = scene.add.text(TEXT_X, 58, '', plain(22, PALETTE.muted)).setOrigin(0, 0);
    const stars = Array.from({ length: chefMaxLevel() }, (_, i) => scene.add.image(TEXT_X + 16 + i * 34, 106, 'star').setScale(0.42));
    const skill = scene.add
      .text(TEXT_X, 130, '', { ...plain(22, PALETTE.saffronDark, true), wordWrap: wrapStyle(TILE.width - TEXT_X - 18), lineSpacing: 2 })
      .setOrigin(0, 0);
    const button = new Button(scene, TEXT_X + BUTTON.width / 2, BUTTON_Y, BUTTON.width, BUTTON.height, () => this.levelUp(id));
    button.sound = null;
    button.releaseOnly = true;
    const max = scene.add.text(TEXT_X, BUTTON_Y, t('chefs.maxed'), outlined(34, { color: 0xffe066, stroke: 0x8a4a00 })).setOrigin(0, 0.5);
    const dutyButton = new Button(scene, DUTY_BUTTON.x, BUTTON_Y, DUTY_BUTTON.width, DUTY_BUTTON.height, () => this.putOnDuty(id));
    dutyButton.setLabel(t('chefs.putOnDuty')).setButtonStyle(BUTTON_STYLES.toggle);
    dutyButton.sound = null;
    dutyButton.releaseOnly = true;
    // The tag of the chef on duty: a gold pill.
    const tagBg = scene.add.image(0, 0, card(scene, 'chef-duty-tag', DUTY_BUTTON.width, DUTY_BUTTON.height, { top: 0xffe98a, bottom: 0xf2b21c, border: 0xb87800, radius: 27 })).setScale(1 / ART_RES);
    const tagText = scene.add.text(0, -1, t('chefs.onDuty'), outlined(24, { color: 0xffffff, stroke: 0x8a4a00 })).setOrigin(0.5);
    tagText.setScale(Math.min(1, (DUTY_BUTTON.width - 28) / tagText.width));
    const dutyTag = scene.add.container(DUTY_BUTTON.x, BUTTON_Y, [tagBg, tagText]);
    const container = scene.add.container(x, y, [bg, glow, person, name, city, ...stars, skill, button, max, dutyButton, dutyTag]);
    return { id, container, bg, glow, person, dark: true, name, city, stars, skill, button, max, dutyButton, dutyTag };
  }

  private pressCardAd(): void {
    const state = this.economy();
    if (canUseChefCardAd(state)) {
      this.onCardAd();
      return;
    }
    floatingText(this.scene, this.cardAdButton.x, this.cardAdButton.y + 60, t('chefs.cardAdWait', { time: tDurationShort(Math.ceil(state.chefCardCooldown)) }), PALETTE.cream, 30, this.fxDepth);
  }

  // Whether a press at the screen point is inside the list's band (taps outside it belong to the card).
  private inList(y: number): boolean {
    return y >= this.top + LIST_TOP && y <= this.top + LIST_BOTTOM;
  }

  render(): void {
    if (!this.active) return;
    const state = this.economy();
    this.poolText.setText(t('chefs.pool', { count: state.chefs.pool }));
    // The free card ad: "+1 card", or the time left while it cools down (greyed out).
    const cardReady = canUseChefCardAd(state);
    this.cardAdButton.setLabel(cardReady ? t('chefs.cardAd', { count: ADS.chefCardCount }) : tDurationShort(Math.ceil(state.chefCardCooldown)), cardReady && adIcon() !== undefined);
    this.cardAdButton.setButtonStyle(cardReady ? BUTTON_STYLES.toggle : BUTTON_STYLES.disabled, cardReady);
    for (const tile of this.tiles) {
      const { id } = tile;
      const level = state.chefs.levels[id];
      const lock = chefLock(state, id);
      const locked = lock !== null;
      const needed = cardsForNextLevel(state, id);
      const ready = canLevelUpChef(state, id);
      const onDuty = state.chefs.dutyChef === id;
      const look = locked ? 'locked' : onDuty ? 'duty' : ready ? 'ready' : level > 0 ? 'recruited' : 'open';
      tile.bg.setTexture(card(this.scene, `chef-tile-${look}-${TILE.width}x${TILE.height}`, TILE.width, TILE.height, TILE_LOOKS[look]));
      // A chef who cannot join yet is a silhouette with the reason; rebuilt when that changes (the first chef reaching level 2).
      if (tile.dark !== locked) {
        tile.person.destroy();
        tile.person = this.createPerson(this.scene, id, locked);
        tile.container.addAt(tile.person, 2);
        tile.dark = locked;
      }
      const reason = !lock
        ? ''
        : lock.kind === 'city'
          ? t('chefs.locked', { city: t(`city.${cityConfig(this.cityIndex(id)).id}` as TranslationKey) })
          : t('chefs.needsFirst', { name: chefName(lock.chef), level: 2 });
      tile.city.setText(onDuty ? t('chefs.dutyBonus', { value: `${Math.round(dutyKitchenBonus(state.chefs) * 100)}%` }) : reason);
      tile.city.setColor(toCss(onDuty ? PALETTE.success : PALETTE.muted));
      tile.city.setScale(Math.min(1, (TILE.width - TEXT_X - 16) / Math.max(1, tile.city.width)));
      tile.name.setAlpha(locked ? 0.6 : 1);
      tile.person.setAlpha(locked || level > 0 ? 1 : 0.65);
      tile.stars.forEach((star, i) => star.setAlpha(i < level ? 1 : 0.22).setTint(i < level ? 0xffffff : 0x8a7462));
      // Recruited chefs show what they give now; the others what one level gives.
      tile.skill.setText(level > 0 ? chefSkillText(id, level) : t('chefs.perLevel', { skill: chefSkillText(id, 1) }));
      tile.skill.setColor(toCss(level > 0 ? PALETTE.saffronDark : PALETTE.muted));

      // Every chef who can join shows the price of their next level; it lights up when the pool covers it.
      const maxed = needed === null;
      tile.max.setVisible(maxed);
      tile.button.setVisible(!locked && !maxed);
      if (!locked && !maxed) {
        const label = level === 0 ? t('chefs.recruitCost', { cost: needed }) : t('chefs.levelUpCost', { cost: needed });
        tile.button.setLabel(label, false).setButtonStyle(ready ? BUTTON_STYLES.go : BUTTON_STYLES.disabled, ready);
      }
      // A recruited chef can be put on duty; the one on duty wears the tag instead.
      tile.dutyButton.setVisible(level > 0 && !onDuty);
      tile.dutyTag.setVisible(onDuty);
    }
  }

  // The index of the chef's city in the tour.
  private cityIndex(id: ChefId): number {
    return CHEF_IDS.indexOf(id) % FIRST_CHEF_IDS.length;
  }

  private levelUp(id: ChefId): void {
    if (!this.inList(this.scene.input.activePointer.y)) return;
    if (!this.onLevelUp(id)) return;
    const tile = this.tiles.find((item) => item.id === id)!;
    const x = tile.container.x + 92;
    const y = tile.container.y + this.rowsBox.y + 110;
    audio.play('celebrate');
    sparkle(this.scene, x, y, PALETTE.saffron, this.fxDepth);
    confetti(this.scene, x, y, this.fxDepth);
    this.scene.tweens.add({ targets: tile.person, y: tile.person.y - 30, duration: 160, yoyo: true, ease: 'Quad.easeOut' });
    this.scene.tweens.add({ targets: this.poolText, scale: 1.2, duration: 120, yoyo: true });
    this.render();
  }

  private putOnDuty(id: ChefId): void {
    if (!this.inList(this.scene.input.activePointer.y)) return;
    if (!this.onDuty(id)) return;
    audio.play('unlock', 0.8);
    const tile = this.tiles.find((item) => item.id === id)!;
    sparkle(this.scene, tile.container.x + 92, tile.container.y + this.rowsBox.y + 110, 0xffe08a, this.fxDepth);
    this.scene.tweens.add({ targets: tile.person, y: tile.person.y - 24, duration: 150, yoyo: true, ease: 'Quad.easeOut' });
    this.render();
  }

  // --- Scrolling (like the upgrade drawer: drag, fling, a thin bar) ---------------------------------

  private layoutList(): void {
    this.rowsBox.setY(-this.scroll);
    // Rows entirely out of the band are hidden, so their buttons cannot catch taps meant for the card.
    this.tiles.forEach((tile, i) => {
      const rowIndex = Math.floor(i / 2);
      const y = this.top + LIST_TOP + rowIndex * ROW_HEIGHT - this.scroll;
      tile.container.setVisible(y + ROW_HEIGHT > this.top + LIST_TOP && y < this.top + LIST_BOTTOM);
    });
    this.drawScrollBar();
  }

  private drawScrollBar(): void {
    this.scrollBar.clear();
    if (this.maxScroll <= 0) return;
    const view = LIST_BOTTOM - LIST_TOP;
    const thumb = Math.max(46, (view * view) / (view + this.maxScroll));
    const y = this.top + LIST_TOP + 6 + (view - 12 - thumb) * (this.scroll / this.maxScroll);
    this.scrollBar.fillStyle(0x8a6a45, 0.55).fillRoundedRect(GAME_WIDTH / 2 + CARD_WIDTH / 2 - 26, y, 8, thumb, 4);
  }

  private pressList(pointer: Phaser.Input.Pointer): void {
    if (this.maxScroll <= 0 || this.drag || !this.active || !this.inList(pointer.y)) return;
    this.drag = { id: pointer.id, startY: pointer.y, startScroll: this.scroll, moved: false, lastY: pointer.y, lastTime: pointer.time };
    this.scrollSpeed = 0;
  }

  private dragList(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    if (!drag || pointer.id !== drag.id || !pointer.isDown) return;
    const dy = pointer.y - drag.startY;
    if (!drag.moved && Math.abs(dy) > TAP_SLOP) drag.moved = true;
    if (!drag.moved) return;
    this.scroll = Phaser.Math.Clamp(drag.startScroll - dy, 0, this.maxScroll);
    const dt = Math.max(1, pointer.time - drag.lastTime);
    // Speed in screen pixels per second, smoothed a little (positive: the list moves down the screen).
    this.scrollSpeed = this.scrollSpeed * 0.5 + (((drag.lastY - pointer.y) / dt) * 1000) * 0.5;
    drag.lastY = pointer.y;
    drag.lastTime = pointer.time;
    this.layoutList();
  }

  private releaseList(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    if (!drag || pointer.id !== drag.id) return;
    this.drag = null;
    // A finger that rested before lifting does not fling.
    if (!drag.moved || pointer.time - drag.lastTime > 90) this.scrollSpeed = 0;
  }

  // Every frame: lets a flung list glide to a stop.
  private tickList(_time: number, delta: number): void {
    if (this.drag || Math.abs(this.scrollSpeed) < SCROLL_STOP_SPEED) {
      if (!this.drag) this.scrollSpeed = 0;
      return;
    }
    const dt = Math.min(delta / 1000, 0.05);
    this.scroll = Phaser.Math.Clamp(this.scroll + this.scrollSpeed * dt, 0, this.maxScroll);
    if (this.scroll <= 0 || this.scroll >= this.maxScroll) this.scrollSpeed = 0;
    this.scrollSpeed *= Math.exp(-SCROLL_FRICTION * dt);
    this.layoutList();
  }

  // Scrolls the list to a position (dev and screenshots).
  scrollTo(position: number): void {
    this.scroll = Phaser.Math.Clamp(position, 0, this.maxScroll);
    this.layoutList();
  }
}
