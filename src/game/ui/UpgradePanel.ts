import Phaser from 'phaser';
import {
  type HintRow,
  BUY_AMOUNTS,
  PANTRY,
  autoOrderActive,
  canRestock,
  pantryShare,
  pantryUnlocked,
  restockCost,
  DISH_MAX_LEVEL,
  DISH_TIERS,
  MILESTONE_BONUS,
  RESEARCH_IDS,
  SAFE,
  SAVINGS,
  SAVINGS_IDS,
  expenseShares,
  pantryTimeLeft,
  savingsCost,
  savingsMaxTier,
  shareAtTier,
  type ExpenseId,
  type SavingsId,
  BAKERY,
  CAFE,
  FARM,
  canOpenSchool,
  canSpeedUpClass,
  classSpeedUpSeconds,
  cardsPerClass,
  classSecondsLeft,
  schoolBuyPlan,
  schoolGraduated,
  canOpenFarm,
  farmBuyPlan,
  farmFreshBonus,
  bakeryBillMultiplier,
  bakeryBuyPlan,
  canOpenBakery,
  cafeBuyPlan,
  cafeRate,
  ROOF_BAR,
  arrivals,
  canBuyRoofBar,
  roofBarCost,
  seatingSplit,
  terraceBuyPlan,
  parkingBuyPlan,
  BUS_STOP,
  COURIER_HUB,
  canOpenHub,
  deliveryBillFraction,
  hubBuyPlan,
  hubRateMultiplier,
  busFlow,
  busStopBuyPlan,
  deliveryBuyPlan,
  deliveryFlow,
  offlineCapSeconds,
  safeUpgradeCost,
  SECTION_IDS,
  freeLabSlots,
  labNeedsAttention,
  labSlotCount,
  researchDuration,
  researchMaxLevel,
  researchMaxed,
  canSpeedUpResearch,
  researchSlot,
  cityConfig,
  dishBuyPlan,
  dishCost,
  dishPrice,
  nextLockedDish,
  nextMilestone,
  sectionBuyPlan,
  cleanSeconds,
  staffHelpLevels,
  sectionLoad,
  sectionRates,
  specialties,
  throughput,
  type BuyAmount,
  type EconomyState,
  type ResearchId,
  type SectionId,
} from '../../core/economy';
import { formatNumber } from '../../core/format';
import { getLocale, t, tDuration, tDurationShort, type TranslationKey } from '../../i18n';
import { researchEffect, researchName } from './progressText';
import { FONT, GAME_WIDTH, LAYOUT, MAX_GAME_HEIGHT, PALETTE, toCss } from '../config';
import { adIcon } from '../ads/AdService';
import { DISH_COLORS, SECTION_COLORS } from '../colors';
import { BUTTON_STYLES, Button, TAP_SLOP } from './Button';
import { bakeryIcon, busStopIcon, cafeIcon, farmIcon, schoolIcon, hubIcon, savingsIcon, pantryIcon, deliveryIcon, dishIcon, lockIcon, parkingIcon, progressIcon, roofBarIcon, sectionIcon, terraceIcon } from './icons';
import { ART_RES, paintTexture, roundRect, vGradient } from '../view/paint';
import { card, outlined } from './style';
import { saveSettings, settings } from '../settings';

const MARGIN = 24;
// Eight rows (six sections, delivery, the Night Safe) fit the fixed-height panel. The Expand tab keeps to
// seven: the three savings tracks sit behind one row that opens their own dialog (SavingsModal).
const ROW_HEIGHT = 90;
const ROW_GAP = 4;
const TAB_HEIGHT = 90;
const BUTTON_WIDTH = 270;
const AMOUNT_WIDTH = 150;
const PROGRESS_BAR = { width: 360, height: 18 };

export type Tab = 'restaurant' | 'menu' | 'lab' | 'expand';
// Tabs the unlock ladder can hold back.
export type LockableTab = 'lab' | 'expand';
const TABS: Tab[] = ['restaurant', 'menu', 'lab', 'expand'];
// A part of the restaurant the player tapped in the scene: its upgrade rows open in the drawer.
export type Spot = SectionId | 'parking' | 'busStop' | 'terrace' | 'hub' | 'cafe' | 'bakery' | 'farm' | 'school';
type Mode = { kind: 'closed' } | { kind: 'tab'; tab: Tab } | { kind: 'spot'; spot: Spot };
// What the drawer shows when closed: the tab strip.
export const PANEL_STRIP = 20 + TAB_HEIGHT + 24;
const SLIDE_MS = 260;
// The list of rows scrolls when it does not fit: it shows the band between the tab strip and the panel's bottom.
const LIST_TOP = 20 + TAB_HEIGHT + 8;
const LIST_BOTTOM = LAYOUT.panelHeight - 20;
const SCROLL_FRICTION = 5;
const SCROLL_STOP_SPEED = 10;

const ROW_CARDS = {
  normal: { top: 0xffffff, bottom: 0xfff0d6, border: 0xe6c49a, radius: 24 },
  highlight: { top: 0xfff2ee, bottom: 0xffd2c6, border: 0xec4a3c, radius: 24, borderWidth: 5 },
};

// Warm cream sheet with a glossy top edge, like a menu card.
function paintPanelBackground(scene: Phaser.Scene): string {
  const height = LAYOUT.panelHeight + 60;
  return paintTexture(scene, 'panel-bg', GAME_WIDTH, height, (ctx) => {
    ctx.fillStyle = 'rgba(40,15,5,0.3)';
    roundRect(ctx, 0, 0, GAME_WIDTH, height, 44);
    ctx.fill();
    ctx.fillStyle = '#c98a4a';
    roundRect(ctx, 0, 6, GAME_WIDTH, height, 44);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 12, height, [
      [0, '#fff8ea'],
      [0.25, '#fbeccf'],
      [1, '#f3dcb6'],
    ]);
    roundRect(ctx, 0, 13, GAME_WIDTH, height, 40);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    roundRect(ctx, 40, 18, GAME_WIDTH - 80, 6, 3);
    ctx.fill();
  });
}

export interface RowView {
  title: string;
  level: string;
  detail: string;
  buttonLabel: string;
  buttonIcon: boolean;
  affordable: boolean;
  buyable: boolean;
  highlight: boolean;
  // Texture key of the row's badge.
  icon: string;
  // Not available yet: faded, with a padlock over the badge.
  locked: boolean;
  // Label of the staff help ad button ("+12"), or null to hide it.
  help?: string | null;
  // A small label after the level (e.g. "Busiest", "Kitchen full").
  tag?: { text: string; color: number } | null;
  // Section rows: how loaded the section is (flow / rate; above 1 it is under pressure) and its
  // specialty line. Rows without a load keep the two-line layout.
  load?: number | null;
  specialty?: { text: string; active: boolean } | null;
  // A plain meter under the detail line instead of a load gauge (the pantry's stock): fill 0 to 1.
  meter?: { fill: number; color: number } | null;
}

// The load gauge: green while the section has room, amber near its limit, red under pressure.
const METER_HEIGHT = 15;
export const GAUGE = { height: 6, green: 0x4a8c3a, amber: 0xe0a100, red: 0xc0392b, amberFrom: 0.75, redFrom: 1 };


const HELP_BUTTON = { width: 150, height: 80 };
const SHIMMER_WIDTH = 54;

// A slanted soft band of light, painted once.
function shimmerTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'row-shimmer', SHIMMER_WIDTH, 70, (ctx) => {
    ctx.translate(SHIMMER_WIDTH / 2, 35);
    ctx.transform(1, 0, -0.35, 1, 0, 0);
    const g = ctx.createLinearGradient(-SHIMMER_WIDTH / 2, 0, SHIMMER_WIDTH / 2, 0);
    g.addColorStop(0, 'rgba(255,225,130,0)');
    g.addColorStop(0.5, 'rgba(255,236,160,0.85)');
    g.addColorStop(1, 'rgba(255,225,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-SHIMMER_WIDTH / 2, -35, SHIMMER_WIDTH, 70);
  });
}

export class UpgradeRow extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Image;
  private readonly title: Phaser.GameObjects.Text;
  private readonly level: Phaser.GameObjects.Text;
  private readonly detail: Phaser.GameObjects.Text;
  private readonly tag: Phaser.GameObjects.Text;
  private readonly specialty: Phaser.GameObjects.Text;
  private readonly gauge: Phaser.GameObjects.Graphics;
  private lastGauge = '';
  private readonly icon: Phaser.GameObjects.Image;
  private readonly lock: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Graphics;
  readonly button: Button;
  private readonly help: Button | null;
  private lastHighlight: boolean | null = null;
  private readonly shimmer: Phaser.GameObjects.Image;
  private shimmerTween: Phaser.Tweens.Tween | null = null;

  constructor(scene: Phaser.Scene, y: number, onBuy: () => void, onHelp?: () => void, onTap?: () => void) {
    super(scene, 0, y);
    const width = GAME_WIDTH - MARGIN * 2;
    this.bg = scene.add.image(GAME_WIDTH / 2, 0, '__DEFAULT').setScale(1 / ART_RES);
    // Tapping the row itself (not its buttons) can open something, like the pantry's dialog.
    // Only a press that started on the row counts: a tap that closed a dialog above the row must not fall through to it.
    if (onTap) {
      let pressed = false;
      this.bg
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => (pressed = true))
        .on('pointerout', () => (pressed = false))
        .on('pointerup', (pointer: Phaser.Input.Pointer) => {
          const tap = pressed && pointer.getDistance() < TAP_SLOP;
          pressed = false;
          if (tap) onTap();
        });
    }
    this.icon = scene.add.image(MARGIN + 56, 0, '__DEFAULT').setScale(1 / ART_RES);
    this.lock = scene.add.image(MARGIN + 80, 22, lockIcon(scene)).setScale(1 / ART_RES).setVisible(false);
    this.title = scene.add
      .text(MARGIN + 112, -20, '', { fontFamily: FONT, fontSize: '32px', fontStyle: 'bold', color: toCss(PALETTE.ink) })
      .setOrigin(0, 0.5);
    this.level = scene.add
      .text(0, -18, '', { fontFamily: FONT, fontSize: '26px', color: toCss(PALETTE.muted) })
      .setOrigin(0, 0.5);
    this.tag = scene.add
      .text(0, -18, '', {
        fontFamily: FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: toCss(PALETTE.pomegranate),
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0, 0.5);
    this.detail = scene.add
      .text(MARGIN + 112, 22, '', { fontFamily: FONT, fontSize: '24px', color: toCss(PALETTE.muted) })
      .setOrigin(0, 0.5);
    this.specialty = scene.add
      .text(MARGIN + 112, 22, '', { fontFamily: FONT, fontSize: '21px', fontStyle: 'bold', color: toCss(PALETTE.tileBlue) })
      .setOrigin(0, 0.5)
      .setVisible(false);
    this.gauge = scene.add.graphics();
    this.button = new Button(scene, MARGIN + width - BUTTON_WIDTH / 2 - 14, 0, BUTTON_WIDTH, 80, onBuy, 'coin');
    this.button.sound = 'buy';
    this.glow = scene.add.graphics().setAlpha(0);
    this.glow.lineStyle(10, PALETTE.saffron, 1).strokeRoundedRect(MARGIN - 4, -ROW_HEIGHT / 2 - 4, width + 8, ROW_HEIGHT + 8, 20);
    this.shimmer = scene.add.image(this.button.x, 0, shimmerTexture(scene)).setScale(1 / ART_RES).setAlpha(0).setVisible(false);
    this.add([this.bg, this.icon, this.lock, this.title, this.level, this.tag, this.detail, this.specialty, this.gauge, this.button, this.shimmer, this.glow]);
    // The staff help ad: a small blue button left of the buy button.
    this.help = null;
    if (onHelp) {
      const x = this.button.x - BUTTON_WIDTH / 2 - HELP_BUTTON.width / 2 - 12;
      this.help = new Button(scene, x, 0, HELP_BUTTON.width, HELP_BUTTON.height, onHelp, 'ad');
      this.help.setButtonStyle(BUTTON_STYLES.toggle).setVisible(false);
      this.add(this.help);
    }
    scene.add.existing(this);
  }

  // In a scrolling list the buttons fire on release (a drag scrolls instead of buying).
  setScrolling(on: boolean): void {
    this.button.releaseOnly = on;
    if (this.help) this.help.releaseOnly = on;
  }

  // Switches the row's hit areas off while it is scrolled out of the visible band.
  setTouchable(on: boolean): void {
    for (const target of [this.bg, this.button, this.help]) {
      if (target?.input) target.input.enabled = on;
    }
  }

  render(view: RowView): void {
    if (this.title.text !== view.title) this.title.setText(view.title);
    if (this.icon.texture.key !== view.icon) this.icon.setTexture(view.icon);
    this.lock.setVisible(view.locked);
    if (view.locked) this.icon.setTint(0xbbbbbb);
    else this.icon.clearTint();
    this.level.setText(view.level);
    this.level.x = this.title.x + this.title.width + 12;
    const tag = view.tag ?? null;
    const threeLines = (view.load !== undefined && view.load !== null) || !!view.meter;
    // A meter row (the pantry) has a proper bar along the bottom, so its text sits a little higher.
    const meter = !!view.meter;
    this.title.y = meter ? -27 : threeLines ? -29 : -20;
    this.level.y = this.tag.y = meter ? -25 : threeLines ? -27 : -18;
    this.detail.y = meter ? 5 : threeLines ? -2 : 22;
    this.renderLoad(view);
    this.tag.setVisible(tag !== null);
    if (tag && this.tag.text !== tag.text) this.tag.setText(tag.text);
    if (tag) this.tag.setBackgroundColor(toCss(tag.color));
    this.tag.x = this.level.x + this.level.width + (view.level ? 12 : 0);
    this.detail.setText(view.detail);
    // The detail line shrinks to stay clear of the buttons.
    const helping = !!view.help && this.help !== null;
    const room = GAME_WIDTH - MARGIN * 2 - BUTTON_WIDTH - 150 - (helping ? HELP_BUTTON.width + 12 : 0);
    this.detail.setScale(Math.min(1, room / Math.max(1, this.detail.width)));
    if (this.help) {
      const wasHelping = this.help.visible;
      this.help.setVisible(helping);
      if (helping) this.help.setLabel(view.help!, adIcon() !== undefined);
      if (helping && !wasHelping) {
        this.scene.tweens.add({ targets: this.help, scale: 1.1, duration: 220, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
      }
    }
    this.title.setAlpha(view.locked ? 0.6 : 1);
    this.icon.setAlpha(view.locked ? 0.7 : 1);

    this.button.setVisible(view.buyable || view.buttonLabel !== '');
    this.button.setLabel(view.buttonLabel, view.buttonIcon);
    const style = view.buyable && view.affordable ? BUTTON_STYLES.buy : BUTTON_STYLES.disabled;
    this.button.setButtonStyle(style, view.buyable && view.affordable);

    if (this.lastHighlight !== view.highlight) {
      this.lastHighlight = view.highlight;
      const width = GAME_WIDTH - MARGIN * 2;
      const look = view.highlight ? ROW_CARDS.highlight : ROW_CARDS.normal;
      this.bg.setTexture(card(this.scene, `row-${view.highlight ? 'hot' : 'plain'}`, width, ROW_HEIGHT, look));
    }
  }

  // The load gauge along the bottom of a section row and its specialty line.
  private renderLoad(view: RowView): void {
    const threeLines = (view.load !== undefined && view.load !== null) || !!view.meter;
    const show = threeLines && !!view.specialty;
    this.specialty.setVisible(show);
    if (show) {
      this.specialty.setText(view.specialty!.text).setAlpha(view.specialty!.active ? 1 : 0.65);
      this.specialty.y = 21;
      const room = GAME_WIDTH - MARGIN * 2 - BUTTON_WIDTH - 150;
      this.specialty.setScale(Math.min(1, room / Math.max(1, this.specialty.width)));
    }
    const key = view.meter ? `m${view.meter.fill.toFixed(3)}:${view.meter.color}` : threeLines ? view.load!.toFixed(2) : '';
    if (key === this.lastGauge) return;
    this.lastGauge = key;
    this.gauge.clear();
    if (!threeLines) return;
    const x = MARGIN + 112;
    const width = GAME_WIDTH - MARGIN * 2 - BUTTON_WIDTH - 150;
    const y = 36;
    if (view.meter) {
      // A visible track (with a rim) even when the bar is empty.
      const h = METER_HEIGHT;
      const top = 27;
      this.gauge.fillStyle(0x000000, 0.2).fillRoundedRect(x, top, width, h, h / 2);
      this.gauge.lineStyle(2, 0x8a6a45, 0.6).strokeRoundedRect(x, top, width, h, h / 2);
      if (view.meter.fill > 0) {
        this.gauge.fillStyle(view.meter.color, 1).fillRoundedRect(x + 2, top + 2, Math.max(h - 4, (width - 4) * view.meter.fill), h - 4, (h - 4) / 2);
        this.gauge.fillStyle(0xffffff, 0.3).fillRoundedRect(x + 6, top + 4, Math.max(0, (width - 12) * view.meter.fill - 8), 3, 1.5);
      }
      return;
    }
    // Full bar = a load of 1.5; the amber and red marks sit where the colours change.
    const fill = Math.min(1, view.load! / 1.5);
    const color = view.load! > GAUGE.redFrom ? GAUGE.red : view.load! >= GAUGE.amberFrom ? GAUGE.amber : GAUGE.green;
    this.gauge.fillStyle(0x000000, 0.12).fillRoundedRect(x, y, width, GAUGE.height, 3);
    this.gauge.fillStyle(color, 1).fillRoundedRect(x, y, Math.max(GAUGE.height, width * fill), GAUGE.height, 3);
    this.gauge.fillStyle(0xffffff, 0.8).fillRect(x + (width * GAUGE.redFrom) / 1.5 - 1, y - 2, 2, GAUGE.height + 4);
  }

  // A soft gold sweep across the buy button every few seconds, for a row worth a look.
  setHinted(hinted: boolean): void {
    if (hinted === (this.shimmerTween !== null)) return;
    if (!hinted) {
      this.shimmerTween?.remove();
      this.shimmerTween = null;
      this.shimmer.setVisible(false).setAlpha(0);
      return;
    }
    const reach = BUTTON_WIDTH / 2 - SHIMMER_WIDTH / 2 - 6;
    this.shimmer.setVisible(true);
    this.shimmerTween = this.scene.tweens.add({
      targets: this.shimmer,
      x: { from: this.button.x - reach, to: this.button.x + reach },
      duration: 900,
      repeat: -1,
      repeatDelay: 2600,
      delay: Math.random() * 1500,
      ease: 'Sine.easeInOut',
      onUpdate: (_tween, target: Phaser.GameObjects.Image) => {
        const p = (target.x - (this.button.x - reach)) / (2 * reach);
        target.setAlpha(Math.sin(Math.PI * Phaser.Math.Clamp(p, 0, 1)) * 0.85);
      },
      onRepeat: () => this.shimmer.setAlpha(0),
    });
  }

  // Short flash after a purchase.
  pulse(): void {
    this.scene.tweens.add({ targets: this.icon, scale: 1.25, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
  }

  // Draws the eye to this row: a blinking outline and a bouncing buy button.
  flash(): void {
    this.scene.tweens.killTweensOf([this.glow, this.button]);
    this.glow.setAlpha(0);
    this.button.setScale(1);
    this.scene.tweens.add({ targets: this.glow, alpha: 1, duration: 180, yoyo: true, repeat: 2 });
    this.scene.tweens.add({ targets: this.button, scale: 1.12, duration: 180, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
  }
}

interface LabRowView {
  title: string;
  level: string;
  detail: string;
  // 0..1 while the project runs, null otherwise.
  progress: number | null;
  buttonLabel: string;
  // 'speedUp': running, and an ad can still halve the time left.
  state: 'start' | 'running' | 'speedUp' | 'ready' | 'blocked' | 'maxed';
}

// One research project in the Lab tab: start it, watch its progress bar, collect it.
class LabRow extends Phaser.GameObjects.Container {
  private readonly title: Phaser.GameObjects.Text;
  private readonly level: Phaser.GameObjects.Text;
  private readonly detail: Phaser.GameObjects.Text;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly icon: Phaser.GameObjects.Image;
  readonly button: Button;
  private lastState: LabRowView['state'] | null = null;

  constructor(scene: Phaser.Scene, y: number, id: ResearchId, onPress: () => void) {
    super(scene, 0, y);
    const width = GAME_WIDTH - MARGIN * 2;
    const bg = scene.add
      .image(GAME_WIDTH / 2, 0, card(scene, 'row-plain', width, ROW_HEIGHT, ROW_CARDS.normal))
      .setScale(1 / ART_RES);
    this.icon = scene.add.image(MARGIN + 56, 0, progressIcon(scene, id)).setScale(1 / ART_RES);
    this.title = scene.add
      .text(MARGIN + 112, -20, '', { fontFamily: FONT, fontSize: '32px', fontStyle: 'bold', color: toCss(PALETTE.ink) })
      .setOrigin(0, 0.5);
    this.level = scene.add
      .text(0, -18, '', { fontFamily: FONT, fontSize: '26px', color: toCss(PALETTE.muted) })
      .setOrigin(0, 0.5);
    this.detail = scene.add
      .text(MARGIN + 112, 22, '', { fontFamily: FONT, fontSize: '24px', color: toCss(PALETTE.muted) })
      .setOrigin(0, 0.5);
    this.bar = scene.add.graphics();
    this.button = new Button(scene, MARGIN + width - BUTTON_WIDTH / 2 - 14, 0, BUTTON_WIDTH, 80, onPress, 'ad');
    this.add([bg, this.icon, this.title, this.level, this.detail, this.bar, this.button]);
    scene.add.existing(this);
  }

  setScrolling(on: boolean): void {
    this.button.releaseOnly = on;
  }

  // Switches the button's hit area off while the row is scrolled out of the visible band.
  setTouchable(on: boolean): void {
    if (this.button.input) this.button.input.enabled = on;
  }

  render(view: LabRowView): void {
    if (this.title.text !== view.title) this.title.setText(view.title);
    this.level.setText(view.level);
    this.level.x = this.title.x + this.title.width + 12;
    this.detail.setText(view.detail).setVisible(view.progress === null);
    // Long effect texts shrink to stay clear of the button.
    this.detail.setScale(1);
    this.detail.setScale(Math.min(1, (GAME_WIDTH - MARGIN * 2 - BUTTON_WIDTH - 150) / Math.max(1, this.detail.width)));
    this.bar.clear();
    if (view.progress !== null) {
      const x = MARGIN + 112;
      const y = 22 - PROGRESS_BAR.height / 2;
      const r = PROGRESS_BAR.height / 2;
      this.bar.fillStyle(0x3a2618, 0.18).fillRoundedRect(x, y, PROGRESS_BAR.width, PROGRESS_BAR.height, r);
      const fill = Math.max(PROGRESS_BAR.height, PROGRESS_BAR.width * view.progress);
      this.bar.fillStyle(PALETTE.success, 1).fillRoundedRect(x, y, fill, PROGRESS_BAR.height, r);
    }
    const speedUp = view.state === 'speedUp';
    this.button.setLabel(view.buttonLabel, speedUp && adIcon() !== undefined);
    const style =
      view.state === 'ready'
        ? BUTTON_STYLES.go
        : view.state === 'start'
          ? BUTTON_STYLES.buy
          : speedUp
            ? BUTTON_STYLES.toggle
            : BUTTON_STYLES.disabled;
    this.button.setButtonStyle(style, view.state === 'ready' || view.state === 'start' || speedUp);
    // A finished project bounces its button until it is collected.
    if (view.state === 'ready' && this.lastState !== 'ready') {
      this.scene.tweens.add({ targets: this.button, scale: 1.08, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (view.state !== 'ready' && this.lastState === 'ready') {
      this.scene.tweens.killTweensOf(this.button);
      this.button.setScale(1);
    }
    this.lastState = view.state;
    this.icon.setAlpha(view.state === 'maxed' ? 0.7 : 1);
  }

  pulse(): void {
    this.scene.tweens.add({ targets: this.icon, scale: 1.25, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
  }
}

// "Lv 5", or "Lv 5 (+10)" when a tap buys more than one level.
function levelText(level: number, levels: number): string {
  return levels > 1 ? t('row.levelGain', { level, gain: levels }) : t('row.level', { level });
}

// A share as a percent with at most one decimal: 0.035 -> "3.5", 0.05 -> "5".
export function percentText(share: number): string {
  const text = String(Math.round(share * 1000) / 10);
  // Turkish and French write a decimal comma.
  return getLocale() === 'tr' || getLocale() === 'fr' ? text.replace('.', ',') : text;
}

// What the next tier of a savings track does to the shares it lowers (or where they stand at the top).
export function savingsEffect(state: EconomyState, id: SavingsId): string {
  const tier = state.savings[id];
  const maxed = tier >= savingsMaxTier(id);
  const now = expenseShares(state);
  return (Object.keys(SAVINGS[id].finalShares) as ExpenseId[])
    .map((expense) => {
      const name = t(`expense.${expense}` as TranslationKey);
      return maxed
        ? t('savings.share', { name, share: percentText(now[expense]) })
        : t('savings.shift', { name, from: percentText(now[expense]), to: percentText(shareAtTier(expense, id, tier + 1)) });
    })
    .join('  ·  ');
}

function milestoneText(level: number, bonus: number): string {
  const next = nextMilestone(level);
  return next === null ? '' : `  ·  ${t('row.nextMilestone', { bonus, level: next })}`;
}

// The entrance's rate counts the drivers too, so its row says how many of them came by car.
function sectionDetail(state: EconomyState, id: SectionId, rate: number): string {
  const parking = id === 'entrance' ? arrivals(state).parking : 0;
  // The dish pit also sets how long the night's cleaning takes.
  if (id === 'dishwashing') return `${t('row.sectionRate', { rate: formatNumber(rate, 2) })} · ${t('row.cleaning', { time: tDuration(Math.ceil(cleanSeconds(state))) })}`;
  if (parking <= 0) return t('row.sectionRate', { rate: formatNumber(rate, 2) });
  return t('row.entranceRate', { rate: formatNumber(rate, 2), cars: formatNumber(parking, 2) });
}

// The upgrade drawer at the bottom of the screen. Closed, it shows only the tabs; a tab opens the
// whole list, and a part of the restaurant tapped in the scene (a spot) opens just its own rows.
export class UpgradePanel extends Phaser.GameObjects.Container {
  private tab: Tab = 'restaurant';
  private mode: Mode = { kind: 'closed' };
  private screenHeight = 0;
  onTabChange: ((tab: Tab) => void) | null = null;
  // Called when a locked tab is pressed (it does not open).
  onLockedTab: ((tab: LockableTab) => void) | null = null;
  // Tabs still locked by the unlock ladder: they stay in place but look disabled and do not open.
  private readonly lockedTabs: Record<LockableTab, boolean> = { lab: false, expand: false };
  private readonly tabLocks: Record<LockableTab, Phaser.GameObjects.Image>;
  private amountUnlocked = true;
  // Called while the drawer slides, with its top edge in screen pixels.
  onMove: ((top: number) => void) | null = null;
  // Called when the drawer closes or another spot opens.
  onSpotChange: ((spot: Spot | null) => void) | null = null;
  // Called when the drawer's mode changes or it is re-laid out: `tab` while a tab is open (the
  // drawer covers the room from `restingTop`), `spot` while a spot is open, `closed` otherwise.
  onOpenChange: ((kind: Mode['kind'], restingTop: number) => void) | null = null;
  // Whether the staff help ad may show (the scene keeps it off in the first minutes).
  staffHelpAllowed = false;
  private lastState: EconomyState | null = null;
  // The section with the BUSIEST tag and the help button. Picked when the view changes and kept
  // until the next change, so they do not hop between rows while the player buys.
  private shownBusiest: SectionId | null = null;
  private readonly sectionRows: UpgradeRow[];
  private readonly safeRow: UpgradeRow;
  private readonly deliveryRow: UpgradeRow;
  private readonly parkingRow: UpgradeRow;
  private readonly cafeRow: UpgradeRow;
  private readonly bakeryRow: UpgradeRow;
  private readonly farmRow: UpgradeRow;
  private readonly schoolRow: UpgradeRow;
  private readonly busStopRow: UpgradeRow;
  private readonly hubRow: UpgradeRow;
  private readonly terraceRow: UpgradeRow;
  private readonly roofBarRow: UpgradeRow;
  private readonly savingsRow: UpgradeRow;
  private readonly dishRows: UpgradeRow[];
  private readonly pantryRow: UpgradeRow;
  // Whether the pantry row is laid out on the Menu tab (it appears with the second dish).
  private pantryShown = false;
  private readonly labRows: LabRow[];
  private readonly labInfo: Phaser.GameObjects.Text;
  private readonly labBadge: Phaser.GameObjects.Container;
  private readonly hintDots: Record<'restaurant' | 'menu' | 'expand', Phaser.GameObjects.Container>;
  private hints = new Set<HintRow>();
  private readonly tabButtons: Record<Tab, Button>;
  private readonly amountButton: Button;
  private readonly handle: Phaser.GameObjects.Container;
  // The rows live in one container clipped to the list band; a drag scrolls them when they do not fit.
  private readonly rowList: Phaser.GameObjects.Container;
  private readonly listMask: Phaser.GameObjects.Graphics;
  private readonly scrollBar: Phaser.GameObjects.Graphics;
  private shownRows: Phaser.GameObjects.Container[] = [];
  private scroll = 0;
  private maxScroll = 0;
  private scrollSpeed = 0;
  private drag: { id: number; startY: number; startScroll: number; moved: boolean; lastY: number; lastTime: number } | null = null;
  private barKey = '';

  constructor(
    scene: Phaser.Scene,
    onBuySection: (id: SectionId) => void,
    onBuyDish: (index: number) => void,
    onResearch: (id: ResearchId) => void,
    onBuySafe: () => void,
    onBuyDelivery: () => void,
    onBuyParking: () => void,
    // The parking row opens a dialog with the valet service and the two wings.
    onOpenParking: () => void,
    onBuyBusStop: () => void,
    onBuyHub: () => void,
    onBuyFarm: () => void,
    onBuyCafe: () => void,
    onBuyBakery: () => void,
    // The cooking school: its buy button, and a tap on the row (collects a graduated class).
    onBuySchool: () => void,
    onTapSchool: () => void,
    // The speed-up ad on the cooking school row while a class runs.
    onSpeedUpSchool: () => void,
    onBuyTerrace: () => void,
    onBuyRoofBar: () => void,
    // The Savings row opens a dialog with the three tracks.
    onOpenSavings: () => void,
    // The staff help ad on the busiest section's row.
    onStaffHelp: (id: SectionId) => void,
    // The pantry row: its restock button, and a tap on the row itself (opens the pantry dialog).
    onRestock: () => void,
    onOpenPantry: () => void,
  ) {
    // The scene places the panel at the bottom of the screen.
    super(scene, 0, 0);
    const bg = scene.add.image(0, -8, paintPanelBackground(scene)).setOrigin(0).setScale(1 / ART_RES);
    // The drawer swallows every press on it, from its top edge to past the bottom of any screen, so
    // a tap on a gap, a margin or the panel's edge never falls through to the restaurant behind it.
    // It is the first child: rows, tabs and buttons sit above it and still win.
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, bg.width, bg.height + MAX_GAME_HEIGHT * ART_RES), Phaser.Geom.Rectangle.Contains);
    this.add(bg);

    // Four tabs, then a button that cycles how many levels a buy tap gets.
    const gap = MARGIN / 2;
    const tabWidth = (GAME_WIDTH - MARGIN * 3 - gap * (TABS.length - 1) - AMOUNT_WIDTH) / TABS.length;
    const tabY = 20 + TAB_HEIGHT / 2;
    const tabX = (i: number) => MARGIN + tabWidth / 2 + i * (tabWidth + gap);
    this.tabButtons = {
      restaurant: new Button(scene, tabX(0), tabY, tabWidth, TAB_HEIGHT, () => this.toggleTab('restaurant')),
      menu: new Button(scene, tabX(1), tabY, tabWidth, TAB_HEIGHT, () => this.toggleTab('menu')),
      lab: new Button(scene, tabX(2), tabY, tabWidth, TAB_HEIGHT, () => this.toggleTab('lab')),
      expand: new Button(scene, tabX(3), tabY, tabWidth, TAB_HEIGHT, () => this.toggleTab('expand')),
    };
    for (const tab of TABS) this.tabButtons[tab].setLabel(t(`tab.${tab}`));
    this.amountButton = new Button(scene, GAME_WIDTH - MARGIN - AMOUNT_WIDTH / 2, tabY, AMOUNT_WIDTH, TAB_HEIGHT, () => this.cycleAmount());
    this.amountButton.setButtonStyle(BUTTON_STYLES.toggle);
    this.showAmount();
    // A small padlock on the corner of a locked tab.
    const makeLock = (tabIndex: number) =>
      scene.add.image(tabX(tabIndex) + tabWidth / 2 - 24, tabY - TAB_HEIGHT / 2 + 16, lockIcon(scene)).setScale(1 / ART_RES).setVisible(false);
    this.tabLocks = { lab: makeLock(2), expand: makeLock(3) };
    // A red "!" on the Lab tab when a project is done or a lab stands idle.
    const dot = scene.add.circle(0, 0, 22, PALETTE.pomegranate).setStrokeStyle(4, 0xffffff);
    const mark = scene.add.text(0, -2, '!', outlined(30)).setOrigin(0.5);
    this.labBadge = scene.add.container(tabX(2) + tabWidth / 2 - 14, tabY - TAB_HEIGHT / 2 + 8, [dot, mark]).setVisible(false);
    scene.tweens.add({ targets: this.labBadge, scale: 1.18, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // A small gold dot with a slow glow on the tabs whose rows hold an upgrade worth a look. It
    // sits on the tab's top left corner, away from the red "!" of the Lab tab.
    const makeDot = (tabIndex: number) => {
      const glow = scene.add.circle(0, 0, 20, 0xffd34d, 0.5).setBlendMode(Phaser.BlendModes.ADD);
      const face = scene.add.circle(0, 0, 11, 0xf5b82e).setStrokeStyle(3, 0xfff4dc);
      const container = scene.add.container(tabX(tabIndex) - tabWidth / 2 + 16, tabY - TAB_HEIGHT / 2 + 8, [glow, face]).setVisible(false);
      scene.tweens.add({ targets: glow, scale: 1.45, alpha: 0.15, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      return container;
    };
    this.hintDots = { restaurant: makeDot(0), menu: makeDot(1), expand: makeDot(3) };
    // A grip on the top edge closes the open drawer.
    const grip = scene.add.graphics();
    grip.fillStyle(0xc98a4a, 1).fillRoundedRect(-70, -26, 140, 40, 18);
    grip.fillStyle(0xfff8ea, 1).fillRoundedRect(-64, -21, 128, 34, 15);
    grip.lineStyle(6, 0xb0763c, 1).beginPath().moveTo(-18, -9).lineTo(0, 3).lineTo(18, -9).strokePath();
    this.handle = scene.add.container(GAME_WIDTH / 2, -6, [grip]).setSize(220, 70).setVisible(false);
    this.handle.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.close());
    this.add([...TABS.map((tab) => this.tabButtons[tab]), this.amountButton, this.tabLocks.lab, this.tabLocks.expand, this.labBadge, this.hintDots.restaurant, this.hintDots.menu, this.hintDots.expand, this.handle]);

    const rowY = (i: number) => 20 + TAB_HEIGHT + 18 + ROW_HEIGHT / 2 + i * (ROW_HEIGHT + ROW_GAP);
    this.sectionRows = SECTION_IDS.map(
      (id, i) => new UpgradeRow(scene, rowY(i), () => onBuySection(id), () => onStaffHelp(id)),
    );
    this.deliveryRow = new UpgradeRow(scene, rowY(SECTION_IDS.length), onBuyDelivery);
    this.safeRow = new UpgradeRow(scene, rowY(SECTION_IDS.length + 1), onBuySafe);
    this.parkingRow = new UpgradeRow(scene, rowY(0), onBuyParking, undefined, onOpenParking);
    this.busStopRow = new UpgradeRow(scene, rowY(1), onBuyBusStop);
    this.hubRow = new UpgradeRow(scene, rowY(2), onBuyHub);
    this.farmRow = new UpgradeRow(scene, rowY(3), onBuyFarm);
    this.cafeRow = new UpgradeRow(scene, rowY(4), onBuyCafe);
    this.bakeryRow = new UpgradeRow(scene, rowY(5), onBuyBakery);
    this.schoolRow = new UpgradeRow(scene, rowY(6), onBuySchool, onSpeedUpSchool, onTapSchool);
    this.terraceRow = new UpgradeRow(scene, rowY(7), onBuyTerrace);
    this.roofBarRow = new UpgradeRow(scene, rowY(8), onBuyRoofBar);
    this.savingsRow = new UpgradeRow(scene, rowY(9), onOpenSavings, undefined, onOpenSavings);
    this.dishRows = DISH_TIERS.map((_, i) => new UpgradeRow(scene, rowY(i), () => onBuyDish(i)));
    this.pantryRow = new UpgradeRow(scene, rowY(0), onRestock, undefined, onOpenPantry);
    this.labRows = RESEARCH_IDS.map((id, i) => new LabRow(scene, rowY(i), id, () => onResearch(id)));
    this.labInfo = scene.add
      .text(GAME_WIDTH / 2, rowY(RESEARCH_IDS.length), '', {
        fontFamily: FONT,
        fontSize: '26px',
        color: toCss(PALETTE.muted),
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5);
    this.rowList = scene.add.container(0, 0, [...this.sectionRows, this.deliveryRow, this.safeRow, this.parkingRow, this.busStopRow, this.hubRow, this.farmRow, this.cafeRow, this.bakeryRow, this.schoolRow, this.terraceRow, this.roofBarRow, this.savingsRow, ...this.dishRows, this.pantryRow, ...this.labRows, this.labInfo]);
    this.scrollBar = scene.add.graphics();
    this.add([this.rowList, this.scrollBar]);
    // The band the rows are clipped to follows the drawer (see tickList); it only applies while the list scrolls.
    this.listMask = scene.make.graphics({}, false);
    this.listMask.fillStyle(0xffffff, 1).fillRect(0, LIST_TOP, GAME_WIDTH, LAYOUT.panelHeight - LIST_TOP + 400);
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

    this.applyMode();
    scene.add.existing(this);
  }

  // Rows each spot opens: the section and what belongs to the same place.
  private spotRows(spot: Spot): UpgradeRow[] {
    if (spot === 'parking') return [this.parkingRow];
    if (spot === 'cafe') return [this.cafeRow];
    if (spot === 'bakery') return [this.bakeryRow];
    if (spot === 'busStop') return [this.busStopRow];
    if (spot === 'hub') return [this.hubRow];
    if (spot === 'farm') return [this.farmRow];
    if (spot === 'school') return [this.schoolRow];
    if (spot === 'terrace') return [this.terraceRow, this.roofBarRow];
    const row = this.sectionRows[SECTION_IDS.indexOf(spot)];
    if (spot === 'kitchen') return [row, this.deliveryRow];
    if (spot === 'cashier') return [row, this.safeRow];
    return [row];
  }

  // Puts the shown rows at their places for the current scroll.
  private layoutRows(): void {
    const rowY = (i: number) => 20 + TAB_HEIGHT + 18 + ROW_HEIGHT / 2 + i * (ROW_HEIGHT + ROW_GAP);
    const clipped = this.maxScroll > 0;
    this.shownRows.forEach((row, i) => {
      row.setY(rowY(i) - this.scroll);
      // Input ignores the clip band: a row scrolled up under the tabs must not catch their taps.
      (row as UpgradeRow | LabRow).setTouchable(!clipped || row.y - ROW_HEIGHT / 2 >= LIST_TOP);
    });
    this.drawScrollBar();
  }

  // A thin bar at the right edge shows where the list is while it scrolls.
  private drawScrollBar(): void {
    const key = `${this.maxScroll}:${Math.round(this.scroll)}:${this.mode.kind}`;
    if (key === this.barKey) return;
    this.barKey = key;
    this.scrollBar.clear();
    if (this.maxScroll <= 0 || this.mode.kind !== 'tab') return;
    const view = LIST_BOTTOM - LIST_TOP;
    const thumb = Math.max(46, (view * view) / (view + this.maxScroll));
    const y = LIST_TOP + 6 + (view - 12 - thumb) * (this.scroll / this.maxScroll);
    this.scrollBar.fillStyle(0x8a6a45, 0.55).fillRoundedRect(GAME_WIDTH - 12, y, 6, thumb, 3);
  }

  // True when the object is this panel or one of its descendants.
  private ownsObject(object: Phaser.GameObjects.GameObject | undefined): boolean {
    for (let o: Phaser.GameObjects.GameObject | null = object ?? null; o; o = o.parentContainer) {
      if (o === this) return true;
    }
    return false;
  }

  private pressList(pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]): void {
    if (this.maxScroll <= 0 || this.mode.kind !== 'tab' || this.drag) return;
    // A press on something above the drawer (a dialog's dim) must not scroll the list behind it.
    if (!this.ownsObject(currentlyOver[0])) return;
    const local = pointer.y - this.y;
    if (local < LIST_TOP || local > LAYOUT.panelHeight) return;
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
    this.layoutRows();
  }

  private releaseList(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    if (!drag || pointer.id !== drag.id) return;
    this.drag = null;
    // A finger that rested before lifting does not fling.
    if (!drag.moved || pointer.time - drag.lastTime > 90) this.scrollSpeed = 0;
  }

  // Every frame: keeps the clip band on the drawer and lets a flung list glide to a stop.
  private tickList(_time: number, delta: number): void {
    this.listMask.setPosition(this.x, this.y);
    if (this.drag || Math.abs(this.scrollSpeed) < SCROLL_STOP_SPEED) {
      if (!this.drag) this.scrollSpeed = 0;
      return;
    }
    const dt = Math.min(delta / 1000, 0.05);
    this.scroll = Phaser.Math.Clamp(this.scroll + this.scrollSpeed * dt, 0, this.maxScroll);
    if (this.scroll <= 0 || this.scroll >= this.maxScroll) this.scrollSpeed = 0;
    this.scrollSpeed *= Math.exp(-SCROLL_FRICTION * dt);
    this.layoutRows();
  }

  private visibleHeight(): number {
    if (this.mode.kind === 'closed') return PANEL_STRIP;
    if (this.mode.kind === 'tab') return LAYOUT.panelHeight;
    return PANEL_STRIP - 6 + this.spotRows(this.mode.spot).length * (ROW_HEIGHT + ROW_GAP) + 18;
  }

  // Screen y of the drawer's top edge once it has finished sliding.
  get restingTop(): number {
    return this.screenHeight - this.visibleHeight();
  }

  get openSpot(): Spot | null {
    return this.mode.kind === 'spot' ? this.mode.spot : null;
  }

  get isClosed(): boolean {
    return this.mode.kind === 'closed';
  }

  // Places the drawer for a (new) screen height without animation.
  layout(screenHeight: number): void {
    this.screenHeight = screenHeight;
    this.scene.tweens.killTweensOf(this);
    this.setY(this.restingTop);
    this.onMove?.(this.y);
    this.onOpenChange?.(this.mode.kind, this.restingTop);
  }

  private setMode(mode: Mode): void {
    const spotBefore = this.openSpot;
    this.mode = mode;
    this.shownBusiest = mode.kind !== 'closed' && this.lastState ? throughput(this.lastState).bottleneck : null;
    if (mode.kind === 'tab') this.tab = mode.tab;
    this.applyMode();
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      y: this.restingTop,
      duration: SLIDE_MS,
      ease: 'Cubic.easeOut',
      onUpdate: () => this.onMove?.(this.y),
    });
    this.onOpenChange?.(mode.kind, this.restingTop);
    if (this.openSpot !== spotBefore) this.onSpotChange?.(this.openSpot);
    if (mode.kind === 'tab') this.onTabChange?.(mode.tab);
    // Draw the new rows right away instead of on the next refresh tick.
    if (this.lastState) this.refresh(this.lastState);
  }

  private toggleTab(tab: Tab): void {
    if (tab === 'lab' || tab === 'expand') {
      if (this.lockedTabs[tab]) {
        this.onLockedTab?.(tab);
        return;
      }
    }
    if (this.mode.kind === 'tab' && this.mode.tab === tab) this.close();
    else this.showTab(tab);
  }

  showSpot(spot: Spot): void {
    if (this.openSpot === spot) return;
    this.setMode({ kind: 'spot', spot });
  }

  close(): void {
    if (this.mode.kind !== 'closed') this.setMode({ kind: 'closed' });
  }

  get buyAmount(): BuyAmount {
    return settings.buyAmount;
  }

  private cycleAmount(): void {
    settings.buyAmount = BUY_AMOUNTS[(BUY_AMOUNTS.indexOf(settings.buyAmount) + 1) % BUY_AMOUNTS.length];
    saveSettings();
    this.showAmount();
    if (this.lastState) this.refresh(this.lastState);
  }

  private showAmount(): void {
    this.amountButton.setLabel(settings.buyAmount === 'max' ? t('buy.max') : t('buy.amount', { amount: settings.buyAmount }), false);
  }

  pulseSection(id: SectionId): void {
    this.sectionRows[SECTION_IDS.indexOf(id)].pulse();
  }

  // Opens the section's spot and points at its row.
  focusSection(id: SectionId): void {
    this.showSpot(id);
    this.sectionRows[SECTION_IDS.indexOf(id)].flash();
  }

  // Opens the menu tab and points at the dish's row.
  focusDish(index: number): void {
    if (this.mode.kind !== 'tab' || this.tab !== 'menu') this.showTab('menu');
    this.dishRows[index].flash();
  }

  pulseDelivery(): void {
    this.deliveryRow.pulse();
  }

  pulseParking(): void {
    this.parkingRow.pulse();
  }

  pulseCafe(): void {
    this.cafeRow.pulse();
  }

  pulseBakery(): void {
    this.bakeryRow.pulse();
  }

  pulseBusStop(): void {
    this.busStopRow.pulse();
  }

  pulseTerrace(): void {
    this.terraceRow.pulse();
  }

  pulseHub(): void {
    this.hubRow.pulse();
  }

  pulseFarm(): void {
    this.farmRow.pulse();
  }

  pulseSchool(): void {
    this.schoolRow.pulse();
  }

  pulseSavings(): void {
    this.savingsRow.pulse();
  }

  pulseRoofBar(): void {
    this.roofBarRow.pulse();
  }

  pulseSafe(): void {
    this.safeRow.pulse();
  }

  pulsePantry(): void {
    this.pantryRow.pulse();
  }

  pulseDish(index: number): void {
    this.dishRows[index].pulse();
  }

  pulseResearch(id: ResearchId): void {
    this.labRows[RESEARCH_IDS.indexOf(id)].pulse();
  }

  // Locks or unlocks a tab of the unlock ladder (see core/unlocks). A tab that locks while open closes the drawer.
  setTabLocked(tab: LockableTab, locked: boolean): void {
    this.lockedTabs[tab] = locked;
    if (locked && this.mode.kind === 'tab' && this.mode.tab === tab) this.close();
    this.applyMode();
    if (this.lastState) this.refresh(this.lastState);
  }

  isTabLocked(tab: LockableTab): boolean {
    return this.lockedTabs[tab];
  }

  // The buy-amount button stays hidden until the player has levels worth buying in bulk (the saved setting is kept).
  setAmountUnlocked(on: boolean): void {
    this.amountUnlocked = on;
    this.applyMode();
  }

  // Screen position of a section row's buy button (the row must be on screen), for the first-run guide.
  sectionButtonPosition(id: SectionId): { x: number; y: number } {
    const row = this.sectionRows[SECTION_IDS.indexOf(id)];
    return { x: row.x + row.button.x, y: this.y + row.y + row.button.y - 8 };
  }

  // Screen position of the upper part of a tab, for the first-time cues (the hand hangs below it).
  tabPosition(tab: Tab): { x: number; y: number } {
    const button = this.tabButtons[tab];
    return { x: button.x, y: this.y + button.y - TAB_HEIGHT / 4 };
  }

  get amountPosition(): { x: number; y: number } {
    return { x: this.amountButton.x, y: this.y + this.amountButton.y - TAB_HEIGHT / 4 };
  }

  // The tab whose full list is open, if any.
  get openTab(): Tab | null {
    return this.mode.kind === 'tab' ? this.mode.tab : null;
  }

  // Whether a section's row is on screen (a section spot or the Restaurant tab is open).
  isSectionRowShown(id: SectionId): boolean {
    return this.sectionRows[SECTION_IDS.indexOf(id)].visible;
  }

  // A pop when the unlock ladder reveals a tab or the amount button.
  popTab(tab: Tab): void {
    this.pop(this.tabButtons[tab]);
  }

  popAmount(): void {
    this.pop(this.amountButton);
  }

  private pop(target: Phaser.GameObjects.Container): void {
    this.scene.tweens.killTweensOf(target);
    target.setScale(0);
    this.scene.tweens.add({ targets: target, scale: 1, duration: 350, ease: 'Back.easeOut' });
  }

  // Opens the whole list of a tab.
  showTab(tab: Tab): void {
    this.setMode({ kind: 'tab', tab });
  }

  // Rows worth a look (see upgradeHints): a shimmer on their buy buttons and a gold dot on the
  // tab that holds them, unless that tab is the one open.
  setHints(hints: Set<HintRow>): void {
    this.hints = hints;
    this.sectionRows.forEach((row, i) => row.setHinted(hints.has(SECTION_IDS[i])));
    this.deliveryRow.setHinted(hints.has('delivery'));
    this.safeRow.setHinted(hints.has('safe'));
    this.parkingRow.setHinted(hints.has('parking') || hints.has('valet') || hints.has('wing'));
    this.cafeRow.setHinted(hints.has('cafe'));
    this.bakeryRow.setHinted(hints.has('bakery'));
    this.busStopRow.setHinted(hints.has('busStop'));
    this.hubRow.setHinted(hints.has('hub'));
    this.farmRow.setHinted(hints.has('farm'));
    this.schoolRow.setHinted(hints.has('school'));
    this.terraceRow.setHinted(hints.has('terrace'));
    this.roofBarRow.setHinted(hints.has('roofBar'));
    this.pantryRow.setHinted(hints.has('pantry'));
    this.savingsRow.setHinted(SAVINGS_IDS.some((id) => hints.has(id)));
    this.refreshHintDots();
  }

  private refreshHintDots(): void {
    const open = this.mode.kind === 'tab' ? this.mode.tab : null;
    const h = this.hints;
    const restaurant = SECTION_IDS.some((id) => h.has(id)) || h.has('delivery') || h.has('safe');
    const expand = !this.lockedTabs.expand && (h.has('parking') || h.has('valet') || h.has('wing') || h.has('cafe') || h.has('bakery') || h.has('farm') || h.has('school') || h.has('busStop') || h.has('hub') || h.has('terrace') || h.has('roofBar') || SAVINGS_IDS.some((id) => h.has(id)));
    this.hintDots.restaurant.setVisible(restaurant && open !== 'restaurant');
    this.hintDots.menu.setVisible(h.has('pantry') && open !== 'menu');
    this.hintDots.expand.setVisible(expand && open !== 'expand');
  }

  // Shows the rows of the current mode at their places and hides the rest.
  private applyMode(): void {
    const rowY = (i: number) => 20 + TAB_HEIGHT + 18 + ROW_HEIGHT / 2 + i * (ROW_HEIGHT + ROW_GAP);
    const all = [...this.sectionRows, this.deliveryRow, this.safeRow, this.parkingRow, this.busStopRow, this.hubRow, this.farmRow, this.cafeRow, this.bakeryRow, this.schoolRow, this.terraceRow, this.roofBarRow, this.savingsRow, ...this.dishRows, this.pantryRow, ...this.labRows];
    all.forEach((row) => row.setVisible(false));
    this.labInfo.setVisible(false);
    const mode = this.mode;
    const tab = mode.kind === 'tab' ? mode.tab : null;
    let shown: Phaser.GameObjects.Container[] = [];
    if (tab === 'restaurant') shown = [...this.sectionRows, this.deliveryRow, this.safeRow];
    else if (tab === 'menu') {
      // The pantry sits on top once it is open, and the dishes move down a row.
      this.pantryShown = !!this.lastState && pantryUnlocked(this.lastState);
      shown = this.pantryShown ? [this.pantryRow, ...this.dishRows] : this.dishRows;
    }
    else if (tab === 'lab') shown = this.labRows;
    else if (tab === 'expand') shown = [this.parkingRow, this.busStopRow, this.hubRow, this.farmRow, this.cafeRow, this.bakeryRow, this.schoolRow, this.terraceRow, this.roofBarRow, this.savingsRow];
    else if (mode.kind === 'spot') shown = this.spotRows(mode.spot);
    this.shownRows = shown;
    shown.forEach((row) => row.setVisible(true));
    // The list scrolls when its rows do not fit (a tab; a spot only has a few). It starts at the top again.
    const content = shown.length > 0 ? rowY(shown.length - 1) + ROW_HEIGHT / 2 : 0;
    this.maxScroll = tab !== null && tab !== 'lab' ? Math.max(0, Math.ceil(content - LIST_BOTTOM)) : 0;
    this.scroll = 0;
    this.scrollSpeed = 0;
    this.drag = null;
    if (this.maxScroll > 0) this.rowList.setMask(this.listMask.createGeometryMask());
    else this.rowList.clearMask();
    all.forEach((row) => (row as UpgradeRow | LabRow).setScrolling(this.maxScroll > 0));
    this.layoutRows();
    this.labInfo.setVisible(tab === 'lab');
    this.amountButton.setVisible(tab !== 'lab' && this.amountUnlocked);
    this.handle.setVisible(mode.kind !== 'closed');
    this.refreshHintDots();
    for (const id of TABS) {
      this.tabButtons[id].setButtonStyle(tab === id ? BUTTON_STYLES.primary : BUTTON_STYLES.disabled);
      const locked = (id === 'lab' || id === 'expand') && this.lockedTabs[id];
      this.tabButtons[id].setAlpha(locked ? 0.5 : 1);
      if (id === 'lab' || id === 'expand') this.tabLocks[id].setVisible(locked);
    }
    this.labBadge.setVisible(!this.lockedTabs.lab && !!this.lastState && labNeedsAttention(this.lastState));
  }

  refresh(state: EconomyState): void {
    this.lastState = state;
    this.labBadge.setVisible(!this.lockedTabs.lab && labNeedsAttention(state));
    const mode = this.mode;
    if (mode.kind === 'spot') {
      if (mode.spot === 'parking' || mode.spot === 'busStop' || mode.spot === 'terrace' || mode.spot === 'hub' || mode.spot === 'farm' || mode.spot === 'school' || mode.spot === 'cafe' || mode.spot === 'bakery') this.refreshExpand(state);
      else this.refreshSections(state);
    } else if (mode.kind === 'tab') {
      if (mode.tab === 'restaurant') this.refreshSections(state);
      else if (mode.tab === 'menu') this.refreshDishes(state);
      else if (mode.tab === 'expand') this.refreshExpand(state);
      else this.refreshLab(state);
    }
  }

  private refreshLab(state: EconomyState): void {
    const free = freeLabSlots(state) > 0;
    RESEARCH_IDS.forEach((id, i) => {
      const row = this.labRows[i];
      const level = state.lab.levels[id];
      const slot = researchSlot(state, id);
      const title = researchName(id);
      const levelLabel = t('row.level', { level: `${level}/${researchMaxLevel(id)}` });
      if (researchMaxed(state, id)) {
        row.render({ title, level: levelLabel, detail: researchEffect(id, level), progress: null, buttonLabel: t('lab.maxed'), state: 'maxed' });
        return;
      }
      const detail = t('lab.next', { effect: researchEffect(id, level + 1) });
      if (slot && slot.remaining <= 0) {
        row.render({ title, level: levelLabel, detail, progress: null, buttonLabel: t('lab.collect'), state: 'ready' });
      } else if (slot) {
        // The Research Grant may have sped up the lab since this level started.
        const total = Math.max(slot.remaining, researchDuration(state, id));
        row.render({
          title,
          level: levelLabel,
          detail,
          progress: 1 - slot.remaining / total,
          buttonLabel: t('lab.left', { time: tDuration(Math.ceil(slot.remaining)) }),
          state: canSpeedUpResearch(state, id) ? 'speedUp' : 'running',
        });
      } else {
        row.render({
          title,
          level: levelLabel,
          detail,
          progress: null,
          buttonLabel: free ? t('lab.start', { time: tDurationShort(researchDuration(state, id)) }) : t('lab.busy'),
          state: free ? 'start' : 'blocked',
        });
      }
    });
    this.labInfo.setText(`${t('lab.info')}\n${t('lab.slots', { used: state.lab.slots.length, total: labSlotCount(state) })}`);
  }

  private refreshSections(state: EconomyState): void {
    const rates = sectionRates(state);
    const bottleneck = this.shownBusiest ?? throughput(state).bottleneck;
    if (this.shownBusiest === null && this.mode.kind !== 'closed') this.shownBusiest = bottleneck;
    const load = sectionLoad(state);
    const spec = specialties(state);
    const helpLevels = this.staffHelpAllowed ? staffHelpLevels(state, bottleneck) : 0;
    SECTION_IDS.forEach((id, i) => {
      const level = state.sectionLevels[id];
      const { levels, cost } = sectionBuyPlan(state, id, settings.buyAmount);
      this.sectionRows[i].render({
        title: t(`section.${id}` as TranslationKey),
        level: levelText(level, levels),
        detail: sectionDetail(state, id, rates[id]) + milestoneText(level, MILESTONE_BONUS.section),
        buttonLabel: formatNumber(cost),
        buttonIcon: true,
        affordable: state.money >= cost,
        buyable: true,
        highlight: false,
        tag: id === bottleneck ? { text: t('row.busiest'), color: PALETTE.saffronDark } : null,
        load: load[id],
        specialty: {
          text: t('row.specialty', { name: t(`specialty.${id}` as TranslationKey), bonus: Math.round(spec[id].bonus * 100), cap: Math.round(spec[id].cap * 100) }),
          active: spec[id].bonus > 0,
        },
        icon: sectionIcon(this.scene, id, SECTION_COLORS[id]),
        locked: false,
        help: id === bottleneck && helpLevels > 0 ? t('staff.button', { levels: helpLevels }) : null,
      });
    });
    this.refreshDelivery(state);
    // The Night Safe: one level per tap whatever the buy amount says.
    const cost = safeUpgradeCost(state);
    const maxed = !Number.isFinite(cost);
    this.safeRow.render({
      title: t('row.safe'),
      level: t('row.level', { level: `${state.safeLevel}/${SAFE.costs.length}` }),
      detail: t('row.safeDetail', { time: tDurationShort(offlineCapSeconds(state)) }) +
        (maxed ? '' : `  ·  ${t('row.safeNext', { time: tDurationShort(SAFE.secondsPerLevel) })}`),
      buttonLabel: maxed ? t('lab.maxed') : formatNumber(cost),
      buttonIcon: !maxed,
      affordable: state.money >= cost,
      buyable: !maxed,
      highlight: false,
      icon: progressIcon(this.scene, 'nightShift'),
      locked: false,
    });
  }

  // Delivery: one tap opens it, then courier levels follow the buy amount. When the kitchen has
  // no time left for it, a tag says so (the fix is a kitchen upgrade, not more couriers).
  private refreshDelivery(state: EconomyState): void {
    const { levels, cost } = deliveryBuyPlan(state, settings.buyAmount);
    const level = state.deliveryLevel;
    const flow = deliveryFlow(state);
    const kitchenFull = level > 0 && flow.limitedBy === 'kitchen';
    this.deliveryRow.render({
      title: t('row.delivery'),
      level: level > 0 ? levelText(level, levels) : '',
      detail:
        level === 0
          ? t('row.deliveryClosed')
          : kitchenFull
            ? t('row.deliveryKitchen', { rate: formatNumber(flow.ordersPerSecond, 2), max: formatNumber(flow.courierRate, 2) })
            : t('row.deliveryRate', { rate: formatNumber(flow.ordersPerSecond, 2) }) + milestoneText(level, MILESTONE_BONUS.section),
      buttonLabel: formatNumber(cost),
      buttonIcon: true,
      affordable: state.money >= cost,
      buyable: true,
      highlight: false,
      icon: deliveryIcon(this.scene),
      locked: false,
      tag: kitchenFull ? { text: t('row.kitchenFull'), color: 0xd9822b } : null,
    });
  }

  // Ways in: the parking lot (one tap opens it, then levels follow the buy amount) and valet
  // service (bought once, offered when the lot is big enough).
  private refreshExpand(state: EconomyState): void {
    const { levels, cost } = parkingBuyPlan(state, settings.buyAmount);
    const level = state.parkingLevel;
    const a = arrivals(state);
    this.parkingRow.render({
      title: t('row.parking'),
      level: level > 0 ? levelText(level, levels) : '',
      detail:
        level === 0
          ? t('row.parkingClosed')
          : t('row.parkingDetail', { rate: formatNumber(a.parking, 2), bonus: Math.round((a.billMultiplier - 1) * 100) }) +
            milestoneText(level, MILESTONE_BONUS.section),
      tag: level > 0 && (!state.valet || state.wings < 2) ? { text: t('row.parkingExtras'), color: PALETTE.success } : null,
      buttonLabel: formatNumber(cost),
      buttonIcon: true,
      affordable: state.money >= cost,
      buyable: true,
      highlight: false,
      icon: parkingIcon(this.scene),
      locked: false,
    });
    this.refreshBusStop(state);
    this.refreshHub(state);
    this.refreshFarm(state);
    this.refreshCafe(state);
    this.refreshBakery(state);
    this.refreshSchool(state);
    this.refreshTerrace(state);
    this.refreshSavings(state);
  }

  // The savings tracks sit behind one row: how many of the tiers are bought and what the running costs take now.
  private refreshSavings(state: EconomyState): void {
    const done = SAVINGS_IDS.reduce((sum, id) => sum + state.savings[id], 0);
    const total = SAVINGS_IDS.reduce((sum, id) => sum + savingsMaxTier(id), 0);
    const shares = expenseShares(state);
    const costs = Object.values(shares).reduce((sum, share) => sum + share, 0);
    const affordable = SAVINGS_IDS.some((id) => Number.isFinite(savingsCost(state, id)) && state.money >= savingsCost(state, id));
    this.savingsRow.render({
      title: t('row.savings'),
      level: t('row.level', { level: `${done}/${total}` }),
      detail: t('row.savingsDetail', { share: percentText(costs) }),
      buttonLabel: t('row.open'),
      buttonIcon: false,
      affordable: true,
      buyable: true,
      highlight: false,
      icon: savingsIcon(this.scene),
      locked: false,
      tag: affordable ? { text: t('row.savingsAvailable'), color: PALETTE.success } : null,
    });
  }

  // The roof terrace: one tap opens it, then levels follow the buy amount; the roof bar is bought
  // once the terrace is big enough.
  private refreshTerrace(state: EconomyState): void {
    const { levels, cost } = terraceBuyPlan(state, settings.buyAmount);
    const level = state.terraceLevel;
    const split = seatingSplit(state);
    this.terraceRow.render({
      title: t('row.terrace'),
      level: level > 0 ? levelText(level, levels) : '',
      detail:
        level === 0
          ? t('row.terraceClosed')
          : t('row.terraceRate', { rate: formatNumber(split.terrace, 2), bonus: Math.round((split.billMultiplier - 1) * 100) }) +
            milestoneText(level, MILESTONE_BONUS.section),
      buttonLabel: formatNumber(cost),
      buttonIcon: true,
      affordable: state.money >= cost,
      buyable: true,
      highlight: false,
      icon: terraceIcon(this.scene),
      locked: false,
    });
    const rate = Math.round((ROOF_BAR.rateMultiplier - 1) * 100);
    const barPrice = roofBarCost(state);
    const open = canBuyRoofBar(state);
    this.roofBarRow.render({
      title: t('row.roofBar'),
      level: '',
      detail: state.roofBar
        ? t('row.roofBarOwned', { rate })
        : open
          ? t('row.roofBarOffer', { rate })
          : t('row.roofBarLocked', { level: ROOF_BAR.minTerraceLevel }),
      buttonLabel: state.roofBar ? t('row.owned') : formatNumber(barPrice),
      buttonIcon: !state.roofBar,
      affordable: open && state.money >= barPrice,
      buyable: open,
      highlight: false,
      icon: roofBarIcon(this.scene),
      locked: !state.roofBar && !open,
    });
  }

  // The courier hub: locked until delivery is open at a level worth the plot, then one tap builds it and
  // levels follow the buy amount. It only helps as far as the kitchen has capacity for delivery, so the
  // row says so when the kitchen is what holds delivery back.
  private refreshHub(state: EconomyState): void {
    const { levels, cost } = hubBuyPlan(state, settings.buyAmount);
    const level = state.hubLevel;
    const open = canOpenHub(state);
    const flow = deliveryFlow(state);
    const kitchenFull = level > 0 && flow.limitedBy === 'kitchen';
    const rate = formatNumber(hubRateMultiplier(state), 2);
    const bill = Math.round(deliveryBillFraction(state) * 100);
    this.hubRow.render({
      title: t('row.hub'),
      level: level > 0 ? levelText(level, levels) : '',
      detail:
        level === 0
          ? open
            ? t('row.hubClosed')
            : t('row.hubLocked', { level: COURIER_HUB.requiresDeliveryLevel })
          : kitchenFull
            ? t('row.hubKitchen', { rate, bill })
            : t('row.hubRate', { rate, bill }) + milestoneText(level, MILESTONE_BONUS.section),
      buttonLabel: formatNumber(cost),
      buttonIcon: true,
      affordable: open && state.money >= cost,
      buyable: level > 0 || open,
      highlight: false,
      icon: hubIcon(this.scene),
      locked: level === 0 && !open,
      tag: kitchenFull ? { text: t('row.kitchenFull'), color: 0xd9822b } : null,
    });
  }

  // The bus stop: one tap opens it, then levels follow the buy amount. When the dining room has
  // no free tables for the riders, a tag says so (the fix is more seating, not more buses).
  private refreshBusStop(state: EconomyState): void {
    const { levels, cost } = busStopBuyPlan(state, settings.buyAmount);
    const level = state.busStopLevel;
    const flow = busFlow(state);
    const seatsFull = level > 0 && flow.limitedBy === 'seats';
    const minutes = Math.round(BUS_STOP.intervalSeconds / 60);
    this.busStopRow.render({
      title: t('row.busStop'),
      level: level > 0 ? levelText(level, levels) : '',
      detail:
        level === 0
          ? t('row.busStopClosed', { minutes })
          : seatsFull
            ? t('row.busStopSeats', { rate: formatNumber(flow.ridersPerSecond, 2), max: formatNumber(flow.busRate, 2) })
            : t('row.busStopRate', { rate: formatNumber(flow.ridersPerSecond, 2), minutes }) + milestoneText(level, MILESTONE_BONUS.section),
      buttonLabel: formatNumber(cost),
      buttonIcon: true,
      affordable: state.money >= cost,
      buyable: true,
      highlight: false,
      icon: busStopIcon(this.scene),
      locked: false,
      tag: seatsFull ? { text: t('row.seatsFull'), color: 0xd9822b } : null,
    });
  }

  // The sidewalk cafe: one tap rents the plot, then levels follow the buy amount.
  private refreshCafe(state: EconomyState): void {
    const { levels, cost } = cafeBuyPlan(state, settings.buyAmount);
    const level = state.cafeLevel;
    this.cafeRow.render({
      title: t('row.cafe'),
      level: level > 0 ? levelText(level, levels) : '',
      detail:
        level === 0
          ? t('row.cafeClosed')
          : t('row.cafeRate', { rate: formatNumber(cafeRate(state), 2), bill: Math.round(CAFE.billFraction * 100) }) + milestoneText(level, MILESTONE_BONUS.section),
      buttonLabel: formatNumber(cost),
      buttonIcon: true,
      affordable: state.money >= cost,
      buyable: true,
      highlight: false,
      icon: cafeIcon(this.scene),
      locked: false,
    });
  }

  // The cooking school: needs a recruited chef, then levels follow the buy amount. The row shows the class's time left, or
  // that it has graduated (a tap on the row collects).
  private refreshSchool(state: EconomyState): void {
    const { levels, cost } = schoolBuyPlan(state, settings.buyAmount);
    const level = state.schoolLevel;
    const open = canOpenSchool(state);
    const done = schoolGraduated(state);
    this.schoolRow.render({
      title: t('row.school'),
      level: level > 0 ? levelText(level, levels) : '',
      detail:
        level === 0
          ? open
            ? t('row.schoolClosed')
            : t('row.schoolLocked')
          : done
            ? t('row.schoolDone')
            : t('row.schoolClass', { time: tDurationShort(Math.ceil(classSecondsLeft(state))), cards: cardsPerClass(level) }),
      tag: done ? { text: '!', color: PALETTE.success } : null,
      help: canSpeedUpClass(state) ? t('ads.schoolReward', { time: tDurationShort(Math.ceil(classSpeedUpSeconds(state))) }) : null,
      buttonLabel: formatNumber(cost),
      buttonIcon: true,
      affordable: open && state.money >= cost,
      buyable: level > 0 || open,
      highlight: done,
      icon: schoolIcon(this.scene),
      locked: level === 0 && !open,
    });
  }

  // The urban farm: needs the pantry's second supplier, then levels follow the buy amount.
  private refreshFarm(state: EconomyState): void {
    const { levels, cost } = farmBuyPlan(state, settings.buyAmount);
    const level = state.farmLevel;
    const open = canOpenFarm(state);
    const bonus = Math.round(farmFreshBonus(state) * 100);
    const maxed = bonus >= Math.round(FARM.maxBonus * 100);
    const next = Math.round(FARM.bonusPerLevel * 1000) / 10;
    this.farmRow.render({
      title: t('row.farm'),
      level: level > 0 ? levelText(level, levels) : '',
      detail:
        level === 0
          ? open
            ? t('row.farmClosed')
            : t('row.farmLocked', { name: t(`supplier.${FARM.minSupplierTier}` as TranslationKey) })
          : maxed ? t('row.farmMax', { bonus }) : t('row.farmRate', { bonus, next }),
      buttonLabel: formatNumber(cost),
      buttonIcon: true,
      affordable: open && state.money >= cost,
      buyable: level > 0 || open,
      highlight: false,
      icon: farmIcon(this.scene),
      locked: level === 0 && !open,
    });
  }

  // The bakery partnership: needs a cafe of some size, then levels follow the buy amount.
  private refreshBakery(state: EconomyState): void {
    const { levels, cost } = bakeryBuyPlan(state, settings.buyAmount);
    const level = state.bakeryLevel;
    const open = canOpenBakery(state);
    const bonus = Math.round((bakeryBillMultiplier(state) - 1) * 100);
    const maxed = bonus >= Math.round(BAKERY.maxBillBonus * 100);
    const next = Math.round(BAKERY.billBonusPerLevel * 1000) / 10;
    this.bakeryRow.render({
      title: t('row.bakery'),
      level: level > 0 ? levelText(level, levels) : '',
      detail:
        level === 0
          ? open
            ? t('row.bakeryClosed')
            : t('row.bakeryLocked', { level: BAKERY.minCafeLevel })
          : maxed ? t('row.bakeryMax', { bonus }) : t('row.bakeryRate', { bonus, next }),
      buttonLabel: formatNumber(cost),
      buttonIcon: true,
      affordable: open && state.money >= cost,
      buyable: level > 0 || open,
      highlight: false,
      icon: bakeryIcon(this.scene),
      locked: level === 0 && !open,
    });
  }

  // The pantry: stock gauge, what it does right now, and a restock button.
  private refreshPantry(state: EconomyState): void {
    const share = pantryShare(state);
    const auto = autoOrderActive(state);
    const stocked = state.pantry.stockSeconds > 0 || auto;
    const bonus = Math.round((PANTRY.freshBonus + farmFreshBonus(state)) * 100);
    const cost = restockCost(state);
    const can = canRestock(state);
    const detail = auto
      ? t('pantry.auto', { bonus })
      : stocked
        ? t('pantry.stocked', { time: tDurationShort(Math.ceil(pantryTimeLeft(state))), bonus })
        : t('pantry.empty');
    this.pantryRow.render({
      title: t('row.pantry'),
      level: t(`supplier.${state.pantry.supplier}` as TranslationKey),
      detail,
      buttonLabel: !can ? t('pantry.full') : cost <= 0 ? t('pantry.free') : formatNumber(cost),
      buttonIcon: can && cost > 0,
      affordable: can && state.money >= cost,
      buyable: can,
      highlight: false,
      icon: pantryIcon(this.scene),
      locked: false,
      meter: { fill: auto ? 1 : share, color: share > 0.25 || auto ? GAUGE.green : share > 0 ? GAUGE.amber : GAUGE.red },
    });
  }

  private refreshDishes(state: EconomyState): void {
    if (pantryUnlocked(state) !== this.pantryShown) this.applyMode();
    if (this.pantryShown) this.refreshPantry(state);
    const nextLocked = nextLockedDish(state);
    const city = cityConfig(state.city);
    DISH_TIERS.forEach((_, i) => {
      const level = state.dishLevels[i];
      const { levels, cost } = dishBuyPlan(state, i, settings.buyAmount);
      const row = this.dishRows[i];
      const title = t(`dish.${city.dishes[i]}` as TranslationKey);
      const icon = dishIcon(this.scene, city.dishes[i], DISH_COLORS[i]);
      if (level > 0) {
        const mastered = level >= DISH_MAX_LEVEL;
        row.render({
          title,
          level: mastered ? t('row.level', { level }) : levelText(level, levels),
          detail:
            t('row.dishPrice', { price: formatNumber(dishPrice(state, i)) }) +
            (mastered ? '' : milestoneText(level, MILESTONE_BONUS.dish)),
          buttonLabel: mastered ? t('row.mastered') : formatNumber(cost),
          buttonIcon: !mastered,
          affordable: state.money >= cost,
          buyable: !mastered,
          highlight: false,
          icon,
          locked: false,
        });
      } else if (i === nextLocked) {
        row.render({
          title,
          level: '',
          detail: t('row.locked'),
          buttonLabel: formatNumber(cost),
          buttonIcon: true,
          affordable: state.money >= cost,
          buyable: true,
          highlight: false,
          icon,
          locked: false,
        });
      } else {
        // Shown ahead of time so the player sees what is coming, but bought strictly in order.
        const previous = t(`dish.${city.dishes[i - 1]}` as TranslationKey);
        row.render({
          title,
          level: '',
          detail: t('row.unlockAfter', { dish: previous }),
          buttonLabel: formatNumber(dishCost(state, i)),
          buttonIcon: true,
          affordable: false,
          buyable: false,
          highlight: false,
          icon,
          locked: true,
        });
      }
    });
  }
}
