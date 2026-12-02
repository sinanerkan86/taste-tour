import Phaser from 'phaser';
import {
  ADS,
  CHEF,
  DISH_MAX_LEVEL,
  EVENTS,
  MILESTONE_BONUS,
  activateRush,
  advanceCleaning,
  advanceDay,
  advanceTime,
  baseIncomePerSecond,
  callNightCrew,
  canCallNightCrew,
  clockText,
  dayArrivalMultiplier,
  cafeFactorNow,
  dayBonusPerSecond,
  dayInfo,
  dayPhase,
  isOpen,
  openProgress,
  dayFraction,
  cleanSeconds,
  isRushPhase,
  setDayLength,
  setDayPhase,
  boostMultiplier,
  PANTRY,
  autoOrderActive,
  buySupplier,
  pantryShare,
  pantryUnlocked,
  restock,
  setAutoOrder,
  busCombo,
  buyDishLevels,
  buySectionLevels,
  canActivateRush,
  canFranchise,
  claimChest,
  claimWeeklyChest,
  claimWeeklyTask,
  saveStreak,
  claimDailyReward,
  claimTask,
  collectResearch,
  criticProgress,
  criticTarget,
  festivalBonusPerSecond,
  grantReview,
  nextEventGap,
  payBusTip,
  payNoteTip,
  noteStreakMultiplier,
  payShelterTip,
  rainArrivalFactor,
  pickEvent,
  pickFestivalDish,
  dailyNeedsAttention,
  dailyRewardReady,
  dayNumber,
  recordTask,
  refreshDaily,
  currentGoal,
  finishedResearch,
  perkOffers,
  researchSlot,
  canSpeedUpResearch,
  researchSpeedUpSeconds,
  speedUpResearch,
  staffHelpLevels,
  startResearch,
  useStaffHelp,
  cityConfig,
  earn,
  incomePerSecond,
  menuSize,
  milestonesReached,
  styleTier,
  nextVipGap,
  passTime,
  newEconomy,
  pendingStars,
  prestige,
  sectionRates,
  tap,
  throughput,
  timeSkipAmount,
  useTimeSkip,
  vipTip,
  adsRemoved,
  buySafeLevel,
  buyDeliveryLevels,
  buyParkingLevels,
  arrivals,
  upgradeHints,
  buyValet,
  BUS_STOP,
  COURIER_HUB,
  buyHubLevels,
  BAKERY,
  CHEF_IDS,
  FARM,

  buySchoolLevels,
  canOpenSchool,
  cardsPerClass,
  canSpeedUpClass,
  classSeconds,
  classSpeedUpSeconds,
  speedUpClass,
  canAdRestock,
  adRestock,
  canUseChefCardAd,
  useChefCardAd,
  classShare,
  collectClass,
  schoolGraduated,
  buyBakeryLevels,
  buyFarmLevels,
  canOpenFarm,
  buyCafeLevels,
  buyWing,
  baristaPayout,
  newSignature,
  setDutyChef,
  signaturePayout,
  stepSignature,
  takeSignature,
  type SignatureState,
  newBarista,
  stepBarista,
  takeBarista,
  type BaristaState,
  type WingId,
  cateringPayout,
  convoySize,
  newCatering,
  stepCatering,
  takeCatering,
  type CateringState,
  busGroupSize,
  busPayout,
  buyBusStopLevels,
  buyRoofBar,
  buySavings,
  dayReceipt,
  buyTerraceLevels,
  terraceRate,
  deliveryFlow,
  incomeBreakdown,
  offlineCapSeconds,
  chefsNeedAttention,
  SHOP,
  franchiseOfferActive,
  franchiseOfferSeconds,
  grantConsumable,
  grantPurchase,
  isConsumable,
  rememberToken,
  tokenGranted,
  type ConsumableId,
  type GrantedPurchase,
  type OneTimeId,
  levelUpChef,
  reviewDuration,
  type ChefId,
  type DayPhaseId,
  type EconomyState,
  type EventKind,
  type ProductId,
  type GrantedReward,
  type PerkId,
  type DailyTask,
  type TaskKind,
  type ResearchId,
  type SavingsId,
  type SectionId,
} from '../../core/economy';
import { ART_RES } from '../view/paint';
import { formatNumber } from '../../core/format';
import { UNLOCK_IDS, dueUnlocks, hasUnlockKeys, unlockKey, unlockRequirement, unlockedFrom, type UnlockId } from '../../core/unlocks';
import { createSave, offlineReward, type OfflineReward, type SaveData } from '../../core/save';
import { t, tDuration, tDurationShort, type TranslationKey } from '../../i18n';
import { adPolicy, adText, showRewardedAd, type AdPlacement } from '../ads/AdService';
import { store } from '../store/StoreService';
import { ChefsModal } from '../ui/ChefsModal';
import { PantryModal } from '../ui/PantryModal';
import { OfferModal } from '../ui/OfferModal';
import { ShopModal, countdownText } from '../ui/ShopModal';
import { SavingsModal } from '../ui/SavingsModal';
import { BaristaModal } from '../ui/BaristaModal';
import { SchoolModal } from '../ui/SchoolModal';
import { CateringModal } from '../ui/CateringModal';
import { ParkingModal } from '../ui/ParkingModal';
import { EdgeCues } from '../ui/EdgeCues';
import { noteBubbleTexture } from '../view/buskerNotes';
import { dropBubbleTexture } from '../view/rainArt';
import type { Person } from '../view/Person';
import { FONT, GAME_WIDTH, PALETTE, toCss } from '../config';
import { FX_DEPTH, ROOM_FX_DEPTH, UI_LAYER_DEPTH, banner, textBusy, confetti, fireworksShow, floatingText, sparkle } from '../fx';
import { notifications } from '../notifications';
import { saves } from '../persistence';
import { AdOfferModal } from '../ui/AdOfferModal';
import { BUTTON_STYLES, Button } from '../ui/Button';
import { DailyModal, taskLabel } from '../ui/DailyModal';
import { DayChip } from '../ui/DayChip';
import { DayReceipt } from '../ui/DayReceipt';
import { EventBar, type EventView } from '../ui/EventBar';
import { FranchiseModal } from '../ui/FranchiseModal';
import { PerkModal, PerksModal } from '../ui/PerkModal';
import { chefName, researchName } from '../ui/progressText';
import { DISH_COLORS } from '../colors';
import { GoalBar } from '../ui/GoalBar';
import { DayStrip } from '../ui/DayStrip';
import { TapCue } from '../ui/TapCue';
import { PANEL_STRIP, UpgradePanel } from '../ui/UpgradePanel';
import { WelcomeBackModal } from '../ui/WelcomeBackModal';
import { BUS_STOP_ANCHOR, BUS_STOP_SPOT, BAKERY_ANCHOR, CAFE_ANCHOR, FARM_ANCHOR, SCHOOL_ANCHOR, DELIVERY_SIGN, HUB_ANCHOR, PARKING_ANCHOR, ROOM, SECTION_ANCHORS, SPOT_ANCHORS, TERRACE_ANCHOR, WORLD, spotAt, type Point } from '../view/layout';
import { SpotMarkers } from '../view/SpotMarkers';
import { RestaurantView } from '../view/RestaurantView';
import { Decor } from '../view/decor';
import { audio } from '../audio';
import type { WorldMapData } from './WorldMapScene';
import { SettingsModal } from '../ui/SettingsModal';
import { NameModal } from '../ui/NameModal';
import { DEFAULT_NAME } from '../../core/restaurantName';
import { addDevMoneyButton } from '../ui/DevMoneyButton'; // TEMP dev money button: remove before release
import { chefHatIcon,dishIcon, gearIcon, giftIcon, globeIcon, shopIcon } from '../ui/icons';
import { counterPill, glossyButton, outlined, paintHudAwning } from '../ui/style';
import { ROOM_MARGIN, RoomCamera } from '../view/RoomCamera';
import { cityTheme } from '../view/themes';

const PANEL_REFRESH_MS = 100;
// The first bus after the game opens or the stop is bought, and how many riders step off at most.
// With auto-order on, a supplier's van shows up this often while the game is open.
const AUTO_VAN_SECONDS = 240;
const FIRST_BUS_SECONDS = 20;
const MAX_BUS_RIDERS_SHOWN = 5;
// HUD and panel draw above everything in the restaurant scene.
const UI_DEPTH = 10000;
// Seen once the player has dragged the view sideways (the edge chevrons stay away after that).
const SIDEWAYS_HINT = 'sideways';
const MONEY_PILL = { width: 380, height: 84 };
const HUD_COIN: Point = { x: GAME_WIDTH / 2 + 20 - MONEY_PILL.width / 2, y: 70 };
const CITY_PILL = { width: 270, height: 60 };
const STARS_PILL = { width: 160, height: 56 };
const GEAR_SIZE = 96;
const HUD_MARGIN = 30;
// Rewarded ad buttons sit in the bottom right corner of the room, this far above the panel.
const AD_BUTTON = { width: 130, height: 68, abovePanel: 80, gap: 14 };
// The green "+" at the right end of the money pill: a time skip (money now) for a rewarded ad.
const PLUS_SIZE = 66;
// The daily rewards button sits in the bottom left corner of the room, level with Rush.
const DAILY_BUTTON = 92;
// The chefs button sits above the daily button, the shop button above Rush.
const CORNER_STACK_GAP = 150;
const PAN_MS = 450;
// The goal card sits this far below the top of the restaurant view.
const GOAL_BAR_Y = 50;
const BANNER_Y = 330;
const AUTOSAVE_MS = 10_000;
// The daily rewards open this long after the welcome-back dialog is collected.
const DAILY_AFTER_WELCOME_MS = 900;
// Shorter absences are paid out silently, as if the game had kept running.
const WELCOME_BACK_MIN_SECONDS = 60;
// The bottleneck tip appears this long into the first session.
const BOTTLENECK_HINT_DELAY_MS = 4000;
const BOTTLENECK_HINT = 'bottleneck';
// The naming dialog opens this long after the scene is up (the loading screen fades out meanwhile).
const NAME_DIALOG_DELAY_MS = 700;
const FRANCHISE_FADE_MS = 600;
// First-run guide steps and the unlock cues sit above the HUD but below dialogs.
const CUE_DEPTH = UI_DEPTH + 50;
const GUIDE_UPGRADE = 'guide:upgrade';
// The franchise kit offer's popup was shown (it pops up once).
const OFFER_HINT = 'offer:franchise_kit';
const GUIDE_DISH = 'guide:dish';
const GUIDE_NIGHT = 'guide:night';
// One unlock is revealed at a time: this long after it became due (the purchase's own celebration finishes first) and
// this long after the previous reveal, both in game time.
const REVEAL_DELAY_MS = 2500;
const REVEAL_GAP_MS = 40_000;
// Gap while several features are due at once (a fast player): catch up quickly.
const REVEAL_BACKLOG_GAP_MS = 6000;
// The day strip closes by itself after this long.
const DAY_STRIP_MS = 4000;
// The day's chip sits left of the goal card, on the same row.
const DAY_CHIP = { x: 20 + 100, width: 200 };
// The day's light and chip are refreshed this often.
const DAY_REFRESH_SECONDS = 0.2;
// A rush makes customers show up this much faster on screen: half of the economy's extra arrivals.
const RUSH_SURGE_SHARE = 0.5;

// The event card sits under the goal card.
const EVENT_BAR_Y = GOAL_BAR_Y + 105;
// Where the rain shower happens: the pavement in front of the door (scrolled to if out of view).
const RAIN_FOCUS: Point = { x: 560, y: 1250 };
// Tour bus tips below this many seconds of income are not worth an ad offer.
const BUS_OFFER_MIN_SECONDS = 20;

// A scene event in progress (see core/economy/events.ts). Events live only while the game runs.
type ActiveEvent =
  | { kind: 'critic'; left: number; start: number; target: number }
  | { kind: 'tourBus'; left: number; taps: number; sinceTap: number; tips: number }
  // ready: the busker has walked in and the set (and its clock) has begun.
  | { kind: 'musician'; left: number; ready: boolean; streak: number; caught: number; tips: number }
  // left counts only at full rain (the fade in and out are extra); sheltered: soaked passers-by taken in under an umbrella.
  | { kind: 'rain'; left: number; sheltered: number; tips: number }
  | { kind: 'festival'; left: number; dish: number };

// A "tap here" cue waiting for the single cue slot. Guide steps go before reveals.
interface CueRequest {
  key: string;
  guide: boolean;
  depth: number;
  target: () => Point;
  caption: string;
  // Dropped (and onSkip called) instead of shown when this is true at its turn.
  skip?: () => boolean;
  onSkip?: () => void;
  onClose: () => void;
}

export interface RestaurantSceneData {
  save: SaveData | null;
  // Set when the scene restarts right after a franchise.
  arrived?: boolean;
  // Set when the scene restarts after a language change: the settings dialog opens again.
  reopenSettings?: boolean;
}

export class RestaurantScene extends Phaser.Scene {
  private economy!: EconomyState;
  private seenHints: string[] = [];
  // The player's name for the restaurant (null until chosen), whether a brand new game is starting, and whether the
  // naming dialog still holds back the first tips.
  private restaurantName: string | null = null;
  private newGame = false;
  private namePending = false;
  private hint: TapCue | null = null;
  private hintId: string | null = null;
  // Unlock ladder (core/unlocks): what the player has unlocked (stored in seenHints) and what is shown on screen
  // (a reveal in progress is unlocked but not shown yet).
  private unlocked = new Set<UnlockId>();
  private shown = new Set<UnlockId>();
  private cueQueue: CueRequest[] = [];
  private upgradeBaseline = 0;
  // Scene clock (sum of frame deltas) for the reveal pacing, when the last reveal played, and the unlock waiting to be revealed.
  private clockMs = 0;
  private lastRevealMs = -Infinity;
  private waiting: { id: UnlockId; since: number } | null = null;
  private starsPill!: Phaser.GameObjects.Image;
  private starsIcon!: Phaser.GameObjects.Image;
  private dayStrip: DayStrip | null = null;
  private view!: RestaurantView;
  private spotMarkers!: SpotMarkers;
  // The hub's catering board (kept while the game is open, never saved), the savings dialog, and the hints at the room's edges.
  private catering: CateringState = newCatering();
  private savingsModal: SavingsModal | null = null;
  private cateringModal: CateringModal | null = null;
  // The cafe's Barista special (kept while the game is open, never saved), its dialog, the parking extras dialog and
  // where the edge pointer sends the player.
  private barista: BaristaState = newBarista();
  private baristaModal: BaristaModal | null = null;
  // The chef on duty's signature plate (kept while the game is open, never saved) and who the view shows on duty.
  private signature: SignatureState = newSignature();
  private lastDuty: ChefId | null = null;
  // The cooking school's graduation dialog.
  private schoolModal: SchoolModal | null = null;
  private parkingModal: ParkingModal | null = null;
  private edgeAnchor: Point = HUB_ANCHOR;
  private edgeCues!: EdgeCues;
  private readonly rainView = new Phaser.Geom.Rectangle();
  private decor!: Decor;
  private decorShown = false;
  private panel!: UpgradePanel;
  private moneyText!: Phaser.GameObjects.Text;
  private incomeText!: Phaser.GameObjects.Text;
  private starsText!: Phaser.GameObjects.Text;
  private franchiseButton!: Button;
  private franchiseCaption!: Phaser.GameObjects.Text;
  private rushButton!: Button;
  private rushCaption!: Phaser.GameObjects.Text;
  private plusButton!: Phaser.GameObjects.Container;
  private plusReady: boolean | null = null;
  // Seconds of play until the next VIP guest walks in.
  private vipCountdown = 0;
  // Seconds to the next bus (the timetable only runs while the game is open).
  private busCountdown = 0;
  // Null until the first UI refresh, so a loaded game does not announce the franchise again.
  private franchiseReady: boolean | null = null;
  private hudCoin!: Phaser.GameObjects.Image;
  private sincePanelRefresh = 0;
  // The restaurant world is drawn by the zoomable, scrollable room camera; HUD, panel and
  // dialogs by a second camera that covers the whole screen. Depth decides which is which.
  private room!: RoomCamera;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private goalBar!: GoalBar;
  // Lab projects already announced as done, so each one is announced once.
  private announcedResearch = new Set<ResearchId>();
  private dailyButton!: Phaser.GameObjects.Container;
  private dailyBadge!: Phaser.GameObjects.Container;
  private dailyCaption!: Phaser.GameObjects.Text;
  private chefsButton!: Phaser.GameObjects.Container;
  private chefsBadge!: Phaser.GameObjects.Container;
  private chefsCaption!: Phaser.GameObjects.Text;
  private chefsAttention: boolean | null = null;
  // Extra star share the franchise bonus ad earned for the franchise being confirmed (0 without it).
  private franchiseBonus = 0;
  private chefsModal: ChefsModal | null = null;
  private pantryModal: PantryModal | null = null;
  // Seconds until the next auto-order van (only while the game is open and auto-order is on).
  private autoVanCountdown = AUTO_VAN_SECONDS;
  private shopButton!: Phaser.GameObjects.Container;
  private shopCaption!: Phaser.GameObjects.Text;
  // The shop button's offer dot and timer pill (shown while the franchise kit offer runs).
  private shopBadge!: Phaser.GameObjects.Container;
  private shopTimer!: Phaser.GameObjects.Text;
  private offerModal: OfferModal | null = null;
  private shopModal: ShopModal | null = null;
  private dailyModal: DailyModal | null = null;
  private dailyAttention: boolean | null = null;
  private event: ActiveEvent | null = null;
  private eventCountdown = 0;
  private lastEvent: EventKind | null = null;
  private forcedEvent: EventKind | null = null;
  private eventBar!: EventBar;
  private dayChip!: DayChip;
  // Live income since the last closing and the receipt slip on screen (one at a time).
  private dayEarned = 0;
  private receipt: DayReceipt | null = null;
  private lastPhase: DayPhaseId = 'morning';
  // Whether the doors are open (null until the first frame, so starting a session announces nothing).
  private open: boolean | null = null;
  private daySince = Infinity;

  constructor() {
    super('Restaurant');
  }

  create(data: RestaurantSceneData): void {
    this.economy = data.save?.economy ?? newEconomy();
    adPolicy.removed = adsRemoved(this.economy);
    this.chefsAttention = null;
    this.chefsModal = null;
    this.pantryModal = null;
    this.autoVanCountdown = AUTO_VAN_SECONDS;
    this.shopModal = null;
    refreshDaily(this.economy, dayNumber(Date.now()));
    this.dailyModal = null;
    this.dailyAttention = null;
    this.seenHints = data.save?.seenHints ?? [];
    this.restaurantName = data.save?.restaurantName ?? null;
    this.newGame = !data.save;
    this.namePending = false;
    this.hint = null;
    this.hintId = null;
    this.cueQueue = [];
    this.clockMs = 0;
    this.lastRevealMs = -Infinity;
    this.waiting = null;
    this.franchiseReady = null;
    this.vipCountdown = ADS.vipFirstGapSeconds;
    this.busCountdown = FIRST_BUS_SECONDS;
    this.event = null;
    this.eventCountdown = EVENTS.firstGapSeconds;
    this.lastEvent = null;
    this.forcedEvent = null;
    audio.setDucked(false);
    audio.setRain(0);
    this.catering = newCatering();
    this.savingsModal = null;
    this.cateringModal = null;
    this.barista = newBarista();
    this.baristaModal = null;
    this.signature = newSignature();
    this.lastDuty = null;
    this.schoolModal = null;
    this.parkingModal = null;
    this.daySince = Infinity;
    // Dev-only shortcuts for testing: /?money=1e6, /?city=2 (look and prices of another city), /?vip=1 (VIP right away),
    // /?event=critic|tourBus|musician|rain|festival (that event in a few seconds), /?parking=30&valet=1 (a lot of that level),
    // /?bus=20 (a bus stop of that level, the first bus in a few seconds), /?terrace=30&bar=1 (a roof terrace of that level),
    // /?day=morning|lunch|afternoon|dinner|closed (that time of day), /?daylen=60 (a day of 60 seconds),
    // /?pantry=3600 (seconds of fresh stock; opens the pantry), /?supplier=4 (supplier tier),
    // /?hub=10 (a courier hub of that level, with delivery opened), /?catering=1 (a catering order in a few seconds),
    // /?cafe=10 (a sidewalk cafe of that level), /?bakery=10 (a bakery partnership of that level; opens a cafe of level 10), /?farm=10 (an urban farm of that level; opens the pantry and its second supplier), /?offer=1 (the franchise kit offer, as after a first franchise), /?school=10 (a cooking school of that level; recruits a chef), /?graduate=1 (the current class graduates in a few seconds), /?barista=1 (a Barista special right away), /?wings=1|2 (parking wings; opens the lot)
    if (import.meta.env.DEV) {
      const params = new URLSearchParams(location.search);
      const money = Number(params.get('money'));
      if (money > 0) this.economy.money = money;
      const city = Number(params.get('city'));
      if (Number.isInteger(city) && city > 0 && !data.arrived) this.economy.city = city;
      if (params.has('vip')) this.vipCountdown = 1;
      const parking = Number(params.get('parking'));
      if (Number.isInteger(parking) && parking > 0) this.economy.parkingLevel = parking;
      if (params.has('valet') && this.economy.parkingLevel > 0) this.economy.valet = true;
      const terrace = Number(params.get('terrace'));
      if (Number.isInteger(terrace) && terrace > 0) this.economy.terraceLevel = terrace;
      if (params.has('bar') && this.economy.terraceLevel > 0) this.economy.roofBar = true;
      const bus = Number(params.get('bus'));
      if (Number.isInteger(bus) && bus > 0) {
        this.economy.busStopLevel = bus;
        this.busCountdown = 3;
      }
      const hub = Number(params.get('hub'));
      if (Number.isInteger(hub) && hub > 0) {
        this.economy.hubLevel = hub;
        this.economy.deliveryLevel = Math.max(this.economy.deliveryLevel, COURIER_HUB.requiresDeliveryLevel);
      }
      if (params.has('catering') && this.economy.hubLevel > 0) this.catering.countdown = 3;
      const cafe = Number(params.get('cafe'));
      if (Number.isInteger(cafe) && cafe > 0) this.economy.cafeLevel = cafe;
      const bakery = Number(params.get('bakery'));
      if (Number.isInteger(bakery) && bakery > 0) {
        this.economy.cafeLevel = Math.max(this.economy.cafeLevel, BAKERY.minCafeLevel);
        this.economy.bakeryLevel = bakery;
      }
      if (params.has('barista') && this.economy.cafeLevel > 0) this.barista.countdown = 0.5;
      // /?duty=<chefId> puts that chef on duty (recruiting them at level 1 if needed), /?signature=1 brings a signature plate in a few seconds (a chef on duty is found if needed)
      const duty = params.get('duty');
      if (duty && (CHEF_IDS as readonly string[]).includes(duty)) {
        this.economy.chefs.levels[duty as ChefId] = Math.max(Number(params.get('dutylevel')) || 1, this.economy.chefs.levels[duty as ChefId]);
        setDutyChef(this.economy, duty as ChefId);
      }
      if (params.has('signature')) {
        if (this.economy.chefs.dutyChef === null) {
          this.economy.chefs.levels[CHEF_IDS[0]] = Math.max(1, this.economy.chefs.levels[CHEF_IDS[0]]);
          setDutyChef(this.economy, CHEF_IDS[0]);
        }
        this.signature.countdown = 2;
      }
      const wings = Number(params.get('wings'));
      if (Number.isInteger(wings) && wings > 0) {
        this.economy.parkingLevel = Math.max(this.economy.parkingLevel, 30);
        this.economy.wings = Math.min(2, wings);
      }
      const supplier = Number(params.get('supplier'));
      if (Number.isInteger(supplier) && supplier >= 0) this.economy.pantry.supplier = Math.min(supplier, PANTRY.suppliers.length - 1);
      if (params.has('pantry')) {
        this.economy.dishLevels[PANTRY.unlockDish] = Math.max(1, this.economy.dishLevels[PANTRY.unlockDish]);
        this.economy.pantry.starterUsed = true;
        this.economy.pantry.stockSeconds = Math.min(Math.max(0, Number(params.get('pantry')) || 0), PANTRY.suppliers[this.economy.pantry.supplier].capacitySeconds);
      }
      const farm = Number(params.get('farm'));
      if (Number.isInteger(farm) && farm > 0) {
        this.economy.dishLevels[PANTRY.unlockDish] = Math.max(1, this.economy.dishLevels[PANTRY.unlockDish]);
        this.economy.pantry.supplier = Math.max(this.economy.pantry.supplier, FARM.minSupplierTier);
        this.economy.farmLevel = farm;
        if (!params.has('pantry')) {
          this.economy.pantry.starterUsed = true;
          this.economy.pantry.stockSeconds = PANTRY.suppliers[this.economy.pantry.supplier].capacitySeconds;
        }
      }
      // /?offer=1 starts the franchise kit offer as if a first franchise had just happened (and shows its popup).
      if (params.has('offer')) {
        this.economy.franchiseOfferEnds = Date.now() + SHOP.franchiseKit.offerSeconds * 1000;
        this.seenHints = this.seenHints.filter((hint) => hint !== OFFER_HINT);
        this.time.delayedCall(3000, () => this.maybeOfferKit());
      }
      const school = Number(params.get('school'));
      if (Number.isInteger(school) && school > 0) {
        this.economy.chefs.levels[CHEF_IDS[0]] = Math.max(1, this.economy.chefs.levels[CHEF_IDS[0]]);
        this.economy.schoolLevel = school;
        this.economy.schoolProgress = 0;
      }
      if (params.has('graduate') && this.economy.schoolLevel > 0) this.economy.schoolProgress = Math.max(0, classSeconds(this.economy.schoolLevel, this.economy.chefs) - 4);
      const daylen = Number(params.get('daylen'));
      if (daylen > 0) setDayLength(daylen);
      const day = params.get('day') as DayPhaseId | null;
      if (day) setDayPhase(this.economy, day);
      const event = params.get('event') as EventKind | null;
      if (event === 'critic' || event === 'tourBus' || event === 'musician' || event === 'rain' || event === 'festival') {
        this.forcedEvent = event;
        this.eventCountdown = 3;
      }
    }
    // Unlock ladder. A save from before it (the first tip seen, no unlock entries) shows everything as it did; every other
    // save shows what is due already, without reveal animations (those are for things that become due while playing).
    // Dev: /?unlock=all unlocks everything.
    this.unlocked = unlockedFrom(this.seenHints);
    if (this.seenHints.includes(BOTTLENECK_HINT) && !hasUnlockKeys(this.seenHints)) {
      UNLOCK_IDS.forEach((id) => this.markUnlocked(id));
      [GUIDE_UPGRADE, GUIDE_DISH, GUIDE_NIGHT].forEach((hint) => this.addHint(hint));
    }
    if (import.meta.env.DEV && new URLSearchParams(location.search).get('unlock') === 'all') UNLOCK_IDS.forEach((id) => this.markUnlocked(id));
    dueUnlocks(this.economy, this.unlockContext(), this.unlocked).forEach((id) => this.markUnlocked(id));
    this.shown = new Set(this.unlocked);
    this.setUpCameras();
    this.input.on('pointerdown', () => audio.unlock());
    const theme = cityTheme(cityConfig(this.economy.city).id);
    audio.setCity(cityConfig(this.economy.city).id);
    this.view = new RestaurantView(this, theme, cityConfig(this.economy.city).dishes, this.restaurantName);
    this.decor = new Decor(this, theme);
    // A note that floats away uncaught breaks the street musician's streak.
    this.view.busker.onMiss = () => {
      if (this.event?.kind === 'musician') this.event.streak = 0;
    };
    this.view.onPayment = (amount, at, kind) => {
      this.showPayment(amount, at);
      if (kind === 'dineIn' && isRushPhase(dayPhase(this.economy))) this.track('rushGuests');
    };
    this.view.onVipTap = (at) => this.offerVip(at);
    this.drawHud();
    this.createTapArea();
    this.createAdButtons();
    this.panel = new UpgradePanel(
      this,
      (id) => this.buySection(id),
      (index) => this.buyDish(index),
      (id) => this.pressResearch(id),
      () => this.buySafe(),
      () => this.buyDelivery(),
      () => this.buyParking(),
      () => this.openParking(),
      () => this.buyBusStop(),
      () => this.buyHub(),
      () => this.buyFarm(),
      () => this.buyCafe(),
      () => this.buyBakery(),
      () => this.buySchool(),
      () => this.offerSchool(),
      () => this.offerSchoolSpeedUp(),
      () => this.buyTerrace(),
      () => this.buyRoofBar(),
      () => this.openSavings(),
      (id) => this.offerStaffHelp(id),
      () => this.restockPantry(),
      () => this.openPantry(),
    );
    this.panel.onTabChange = (tab) => {
      if (this.hint && this.hintId === `unlock:${tab}`) this.hint.close();
    };
    this.panel.onLockedTab = (tab) => {
      const requirement = unlockRequirement(tab);
      if (!requirement) return;
      const dish = t(`dish.${cityConfig(this.economy.city).dishes[requirement.dish - 1]}` as TranslationKey);
      this.note(t('unlock.lockedTab', { dish }));
    };
    this.panel.onMove = (top) => this.placeCornerButtons(top);
    // Any open drawer lets the view scroll the world's bottom (street, lot) above it; a spot
    // also pans its part of the restaurant into the free band.
    this.panel.onOpenChange = (kind, top) => {
      if (kind === 'tab') this.room.setCovered(top);
      else if (kind === 'closed') this.room.uncover();
    };
    this.panel.onSpotChange = (spot) => {
      this.view.headChef.setFocused(spot === 'kitchen');
      if (spot) this.room.reveal(SPOT_ANCHORS[spot], this.panel.restingTop);
      this.refreshSpotMarkers();
    };
    this.spotMarkers = new SpotMarkers(this);
    this.edgeCues = new EdgeCues(
      this,
      this.room,
      FX_DEPTH - 4,
      () => this.room.panTo(this.edgeAnchor),
      () => this.room.panTo(this.view.busker.spot),
    );
    this.edgeCues.setSidewaysSeen(this.seenHints.includes(SIDEWAYS_HINT));
    this.room.onSidewaysDrag = () => {
      if (this.seenHints.includes(SIDEWAYS_HINT)) return;
      this.seenHints.push(SIDEWAYS_HINT);
      this.edgeCues.setSidewaysSeen(true);
      void this.saveGame();
    };
    this.panel.setDepth(UI_DEPTH);
    this.goalBar = new GoalBar(this, GAME_WIDTH / 2, ROOM.top + GOAL_BAR_Y, () => this.followGoal()).setDepth(FX_DEPTH - 3);
    this.eventBar = new EventBar(this, GAME_WIDTH / 2, ROOM.top + EVENT_BAR_Y).setDepth(FX_DEPTH - 3);
    this.dayChip = new DayChip(this, DAY_CHIP.x, ROOM.top + GOAL_BAR_Y, () => this.tapDayChip()).setDepth(FX_DEPTH - 3);
    this.lastPhase = dayInfo(this.economy).phase;
    this.applyUnlockVisibility();
    this.layout();
    this.refreshUi();
    // TEMP dev money button: remove before release
    addDevMoneyButton(this, this.economy, UI_DEPTH, () => { this.refreshUi(); void this.saveGame(); });

    this.setUpSaving();
    void this.syncPurchases();
    if (data.save && !this.payOffline(offlineReward(this.economy, data.save.savedAt, Date.now()))) this.maybeOpenDaily();
    this.announcedResearch = new Set(finishedResearch(this.economy));
    // A game without a name asks for one first (once the loading screen has gone); the first tip waits for it.
    // Dev: /?name=1 asks again.
    const askName = this.restaurantName === null || (import.meta.env.DEV && new URLSearchParams(location.search).has('name'));
    if (askName) {
      this.namePending = true;
      this.time.delayedCall(NAME_DIALOG_DELAY_MS, () => this.openNameDialog(true));
    } else if (!this.seenHints.includes(BOTTLENECK_HINT)) {
      this.time.delayedCall(BOTTLENECK_HINT_DELAY_MS, () => this.showBottleneckHint());
    }
    if (data.arrived) this.welcomeToCity();
    this.refreshOfferBadge();
    if (data.reopenSettings) this.openSettings();
  }

  private cityName(city: number): string {
    return t(`city.${cityConfig(city).id}` as TranslationKey);
  }

  // The world tour opens on top of the restaurant, which keeps running underneath.
  private openWorldMap(): void {
    if (this.scene.isActive('WorldMap')) return;
    this.scene.launch('WorldMap', { economy: this.economy } satisfies WorldMapData);
  }

  private openFranchise(): void {
    if (!canFranchise(this.economy)) return;
    const offer = {
      city: this.cityName(this.economy.city + 1),
      starsNow: this.economy.stars,
      starsGained: pendingStars(this.economy),
      starsWithBonus: pendingStars(this.economy, ADS.franchiseStarBonus),
    };
    this.franchiseBonus = 0;
    new FranchiseModal(
      this,
      offer,
      UI_DEPTH + 100,
      () => this.choosePerk(),
      // The bonus ad: only if it was watched does the franchise go on, with the extra stars.
      () =>
        this.watchAd('franchiseBonus', () => {
          if (!canFranchise(this.economy)) return;
          this.franchiseBonus = ADS.franchiseStarBonus;
          this.choosePerk();
        }),
    );
  }

  // After confirming a franchise the player picks a perk, then moves on.
  private choosePerk(): void {
    const offers = perkOffers(this.economy);
    if (offers.length === 0) {
      this.franchise(null);
      return;
    }
    audio.play('celebrate');
    new PerkModal(this, offers, this.economy.perks, UI_DEPTH + 100, (perk) => this.franchise(perk));
  }

  // Sell the restaurant: save the fresh one in the next city and restart the scene with it.
  private franchise(perk: PerkId | null): void {
    if (!canFranchise(this.economy)) return;
    this.economy = prestige(this.economy, perk, Date.now(), this.franchiseBonus);
    this.franchiseBonus = 0;
    const save = createSave(this.economy, Date.now(), this.seenHints, this.restaurantName);
    void this.saveGame();
    this.input.enabled = false;
    this.cameras.cameras.forEach((camera) => camera.fadeOut(FRANCHISE_FADE_MS, 0, 0, 0));
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.input.enabled = true;
      this.scene.restart({ save, arrived: true } satisfies RestaurantSceneData);
    });
  }

  private welcomeToCity(): void {
    this.cameras.cameras.forEach((camera) => camera.fadeIn(FRANCHISE_FADE_MS, 0, 0, 0));
    this.time.delayedCall(FRANCHISE_FADE_MS, () =>
      this.celebrate(t('banner.newCity', { city: this.cityName(this.economy.city) }), PALETTE.tileBlue),
    );
    this.time.delayedCall(FRANCHISE_FADE_MS + 3000, () => this.maybeOfferKit());
  }

  private openSettings(): void {
    new SettingsModal(this, UI_DEPTH + 100, () => this.restartInNewLanguage(), () => this.openNameDialog(false), this.restaurantName ?? DEFAULT_NAME);
  }

  // The naming dialog. First time (a new game, or a save from before names): it cannot be closed without a name and, for a
  // new game, starts empty; later it is a rename from the settings.
  private openNameDialog(first: boolean): void {
    const initial = this.restaurantName ?? (this.newGame ? '' : DEFAULT_NAME);
    new NameModal(this, UI_DEPTH + 200, initial, !first, (name) => this.nameChosen(name, first));
  }

  // The new name goes on the facade's board (and the hub's signs): the view scrolls to the board, which lights up.
  private nameChosen(name: string, first: boolean): void {
    this.restaurantName = name;
    this.view.setRestaurantName(name);
    void this.saveGame();
    const board = this.view.nameBoard;
    const show = () => {
      board.celebrate();
      this.celebrate(t('banner.restaurantOpen', { name }), PALETTE.success);
    };
    if (this.room.shows(board.anchor, 40)) {
      show();
    } else {
      this.room.panTo(board.anchor);
      this.time.delayedCall(PAN_MS + 50, show);
    }
    if (first && this.namePending) {
      this.namePending = false;
      if (!this.seenHints.includes(BOTTLENECK_HINT)) this.time.delayedCall(BOTTLENECK_HINT_DELAY_MS, () => this.showBottleneckHint());
    }
  }

  // Every text is created in create(), so a new language simply restarts the scene with the game as it is.
  private restartInNewLanguage(): void {
    const save = createSave(this.economy, Date.now(), this.seenHints, this.restaurantName);
    void this.saveGame();
    this.scene.restart({ save, reopenSettings: true } satisfies RestaurantSceneData);
  }

  private saveGame(): Promise<void> {
    return saves.save(this.economy, this.seenHints, this.restaurantName);
  }

  // Opens the drawer on a section's rows (the goal bar and the first tip use it).
  private focusBottleneck(section: SectionId): void {
    this.hint?.close();
    this.panel.focusSection(section);
  }

  // The back button closes an open upgrade drawer first. Returns whether it did.
  closeDrawer(): boolean {
    if (this.panel.isClosed) return false;
    this.panel.close();
    return true;
  }

  // Gold dots on the panel tabs (and a shimmer on the rows) for upgrades worth a look, see
  // upgradeHints. The scene itself only outlines the part whose drawer is open.
  private refreshSpotMarkers(): void {
    this.panel.setHints(upgradeHints(this.economy));
    this.spotMarkers.update(this.panel.openSpot);
  }

  // First-session cue on the busiest section: the room first scrolls to it, then a pulsing ring and
  // a pointing hand wait for a tap. Tapping opens its rows, with the load gauges; the guide goes on with the upgrade cue.
  private showBottleneckHint(): void {
    const busiest = throughput(this.economy).bottleneck;
    const anchor = SECTION_ANCHORS[busiest];
    if (this.hint || this.seenHints.includes(BOTTLENECK_HINT)) return;
    this.room.panTo(anchor);
    this.time.delayedCall(PAN_MS + 50, () => {
      if (this.hint) return;
      this.queueCue({
        key: BOTTLENECK_HINT,
        guide: true,
        depth: FX_DEPTH - 1,
        target: () => this.room.toScreen(anchor),
        caption: t('guide.busiest'),
        onClose: () => {
          this.addHint(BOTTLENECK_HINT);
          void this.saveGame();
          this.focusBottleneck(busiest);
          this.startUpgradeGuide(busiest);
        },
      });
    });
  }

  // Guide step 2: a cue on the busiest section's buy button. It ends on a tap, a purchase or when the drawer shows other rows.
  private startUpgradeGuide(section: SectionId): void {
    if (this.seenHints.includes(GUIDE_UPGRADE)) return;
    const done = () => {
      this.addHint(GUIDE_UPGRADE);
      void this.saveGame();
    };
    this.upgradeBaseline = this.sectionLevelTotal();
    this.queueCue({
      key: GUIDE_UPGRADE,
      guide: true,
      depth: CUE_DEPTH,
      target: () => this.panel.sectionButtonPosition(section),
      caption: t('guide.upgrade'),
      skip: () => !this.panel.isSectionRowShown(section),
      onSkip: done,
      onClose: done,
    });
  }

  private sectionLevelTotal(): number {
    return Object.values(this.economy.sectionLevels).reduce((sum, level) => sum + level, 0);
  }

  // Ends guide cues that no longer apply, and starts step 3: the first time a new dish is affordable, a cue on the goal card.
  private guideTick(): void {
    const hint = this.hint;
    if (hint && this.hintId === GUIDE_UPGRADE && (this.sectionLevelTotal() > this.upgradeBaseline || this.panel.isClosed)) hint.close();
    else if (hint && this.hintId === GUIDE_DISH && menuSize(this.economy) >= 2) hint.close();
    if (!this.seenHints.includes(GUIDE_UPGRADE) || this.seenHints.includes(GUIDE_DISH)) return;
    const done = () => {
      this.addHint(GUIDE_DISH);
      void this.saveGame();
    };
    if (menuSize(this.economy) >= 2) {
      done();
      return;
    }
    const goal = currentGoal(this.economy);
    if (goal.kind !== 'unlockDish' || goal.progress < 1) return;
    this.queueCue({
      key: GUIDE_DISH,
      guide: true,
      depth: CUE_DEPTH,
      target: () => ({ x: this.goalBar.x, y: this.goalBar.y }),
      caption: t('guide.dish'),
      skip: () => this.panel.openTab === 'menu',
      onSkip: done,
      onClose: () => {
        done();
        if (this.panel.openTab !== 'menu' && !this.anyModalOpen()) this.followGoal();
      },
    });
  }

  private addHint(hint: string): void {
    if (!this.seenHints.includes(hint)) this.seenHints.push(hint);
  }

  // --- Unlock ladder and cues --------------------------------------------------------------

  private unlockContext() {
    // The whole first-run guide is done (it is also marked when the player already has two dishes).
    return { tutorialDone: this.seenHints.includes(GUIDE_DISH) };
  }

  private markUnlocked(id: UnlockId): void {
    this.unlocked.add(id);
    this.addHint(unlockKey(id));
  }

  // Shows or hides every ladder feature as it stands in `shown` (layout never changes: hidden things keep their place).
  private applyUnlockVisibility(): void {
    const on = (id: UnlockId) => this.shown.has(id);
    this.dailyButton.setVisible(on('daily'));
    this.dailyCaption.setVisible(on('daily'));
    this.rushButton.setVisible(on('rush'));
    this.rushCaption.setVisible(on('rush'));
    this.plusButton.setVisible(on('rush'));
    this.chefsButton.setVisible(on('chefs'));
    this.chefsCaption.setVisible(on('chefs'));
    this.shopButton.setVisible(on('shop'));
    this.shopCaption.setVisible(on('shop'));
    for (const object of [this.starsPill, this.starsIcon, this.starsText]) object.setVisible(on('stars'));
    this.panel.setTabLocked('expand', !on('expand'));
    this.panel.setTabLocked('lab', !on('lab'));
    this.panel.setAmountUnlocked(on('buyAmount'));
  }

  // Features that become due while playing are revealed one at a time, and only marked unlocked when the reveal plays
  // (dueUnlocks stays the source of truth). A reveal waits for a quiet screen: no cue showing or queued, no dialog, no text,
  // a moment after it became due and a good while after the previous one.
  private checkUnlocks(): void {
    const due = dueUnlocks(this.economy, this.unlockContext(), this.unlocked);
    // The buy-amount button never waits in the queue: it shows at once, whatever else is on screen.
    if (due.includes('buyAmount')) {
      this.markUnlocked('buyAmount');
      void this.saveGame();
      this.playReveal('buyAmount');
      return;
    }
    const head = due[0];
    const gap = due.length > 1 ? REVEAL_BACKLOG_GAP_MS : REVEAL_GAP_MS;
    if (!head) {
      this.waiting = null;
      return;
    }
    if (this.waiting?.id !== head) this.waiting = { id: head, since: this.clockMs };
    if (this.clockMs - this.waiting.since < REVEAL_DELAY_MS || this.clockMs - this.lastRevealMs < gap) return;
    if (this.hint || this.cueQueue.length > 0 || this.anyModalOpen() || textBusy()) return;
    this.waiting = null;
    this.lastRevealMs = this.clockMs;
    this.markUnlocked(head);
    void this.saveGame();
    this.playReveal(head);
  }

  // The thing pops in with a sparkle and a sound, then a captioned cue points at it. No banner: one short line at a time.
  private playReveal(id: UnlockId): void {
    this.shown.add(id);
    this.applyUnlockVisibility();
    audio.play('unlock');
    let at: Point;
    if (id === 'expand' || id === 'lab') {
      this.panel.popTab(id);
      at = this.panel.tabPosition(id);
    } else if (id === 'buyAmount') {
      this.panel.popAmount();
      at = this.panel.amountPosition;
    } else {
      const targets: Record<string, Phaser.GameObjects.GameObject[]> = {
        daily: [this.dailyButton, this.dailyCaption],
        rush: [this.rushButton, this.rushCaption, this.plusButton],
        chefs: [this.chefsButton, this.chefsCaption],
        shop: [this.shopButton, this.shopCaption],
        stars: [this.starsPill, this.starsIcon, this.starsText],
      };
      const objects = targets[id];
      for (const object of objects) {
        const sprite = object as Phaser.GameObjects.Image;
        const to = object instanceof Phaser.GameObjects.Container ? 1 : sprite.scaleX;
        this.tweens.killTweensOf(sprite);
        sprite.setScale(0);
        this.tweens.add({ targets: sprite, scale: to, duration: 350, ease: 'Back.easeOut' });
      }
      const first = objects[0] as Phaser.GameObjects.Container;
      at = { x: first.x, y: first.y };
    }
    sparkle(this, at.x, at.y, PALETTE.saffron, CUE_DEPTH);
    // Without a quiet screen the buy-amount button pops in without its cue.
    if (id === 'buyAmount' && (this.hint || this.cueQueue.length > 0 || this.anyModalOpen() || textBusy())) return;
    const cue = this.unlockCue(id);
    if (cue) this.queueCue(cue);
  }

  private unlockCue(id: UnlockId): CueRequest | null {
    const open = (action: () => void) => () => {
      // The tap itself usually opened it already (a dialog is up, or the tab is open).
      if (!this.anyModalOpen()) action();
    };
    const base = { key: `unlock:${id}`, guide: false, depth: CUE_DEPTH, caption: t(`unlock.${id}.caption` as TranslationKey) };
    const corner = (button: Phaser.GameObjects.Container) => () => ({ x: button.x, y: button.y });
    switch (id) {
      case 'daily':
        return { ...base, target: corner(this.dailyButton), onClose: open(() => this.openDaily()) };
      case 'rush':
        return { ...base, target: corner(this.rushButton), onClose: open(() => this.offerRush()) };
      case 'chefs':
        return { ...base, target: corner(this.chefsButton), onClose: open(() => this.openChefs()) };
      case 'shop':
        return { ...base, target: corner(this.shopButton), onClose: open(() => this.openShop()) };
      case 'expand':
      case 'lab':
        return {
          ...base,
          target: () => this.panel.tabPosition(id),
          onClose: () => {
            if (this.panel.openTab !== id) this.panel.showTab(id);
          },
        };
      case 'buyAmount':
        return { ...base, target: () => this.panel.amountPosition, onClose: () => undefined };
      case 'stars':
        return null;
    }
  }

  private queueCue(request: CueRequest): void {
    if (this.hintId === request.key || this.cueQueue.some((queued) => queued.key === request.key)) return;
    this.cueQueue.push(request);
    this.pumpCues();
  }

  // The cue slot is single: guide steps first, then reveals; nothing while a dialog is open or a note or banner is on screen.
  private pumpCues(): void {
    while (!this.hint && this.cueQueue.length > 0) {
      if (this.anyModalOpen() || textBusy()) return;
      const index = Math.max(0, this.cueQueue.findIndex((queued) => queued.guide));
      const [request] = this.cueQueue.splice(index, 1);
      if (request.skip?.()) {
        request.onSkip?.();
        continue;
      }
      this.hintId = request.key;
      this.hint = new TapCue(
        this,
        request.target,
        request.depth,
        () => {
          this.hint = null;
          this.hintId = null;
          if (!this.sys.isActive()) return;
          request.onClose();
          this.pumpCues();
        },
        request.caption,
      );
    }
  }

  // Dialogs sit at UI_DEPTH + 100 and above, and so does the world map's scene.
  private anyModalOpen(): boolean {
    if (this.namePending || this.scene.isActive('WorldMap')) return true;
    return this.children.list.some((object) => object.active && (object as Phaser.GameObjects.Container).depth >= UI_DEPTH + 100);
  }

  private setUpCameras(): void {
    this.room = new RoomCamera(this, this.cameras.main);
    this.room.onTap = (at, screen) => this.tapRoom(at, screen);
    this.uiCamera = this.cameras.add(0, 0, GAME_WIDTH, this.scale.height);
    // Every frame, before drawing, each top-level object is hidden from the camera it does not
    // belong to. Doing it here also covers objects created later (customers, effects, dialogs).
    const assign = () => {
      const skipRoom = this.cameras.main.id;
      const skipUi = this.uiCamera.id;
      for (const object of this.children.list) {
        const depth = (object as Phaser.GameObjects.GameObject & { depth: number }).depth;
        object.cameraFilter = depth >= UI_LAYER_DEPTH ? skipRoom : skipUi;
      }
    };
    this.events.on(Phaser.Scenes.Events.PRE_RENDER, assign);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PRE_RENDER, assign);
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });
  }

  // The drawer sits at the bottom of the screen; the room gets all the height above its tab strip
  // (an open drawer slides over the room).
  private layout(): void {
    const height = this.scale.height;
    this.room.layout(ROOM.top, height - PANEL_STRIP - ROOM.top);
    this.uiCamera.setSize(GAME_WIDTH, height);
    this.panel.layout(height);
  }

  // The corner buttons ride on the drawer's top edge.
  private placeCornerButtons(top: number): void {
    const adY = top - AD_BUTTON.abovePanel;
    this.rushButton.setY(adY);
    this.rushCaption.setY(adY + AD_BUTTON.height / 2 + 18);
    this.dailyButton.setY(adY - (DAILY_BUTTON - AD_BUTTON.height) / 2);
    this.dailyCaption.setY(adY + AD_BUTTON.height / 2 + 18);
    this.chefsButton.setY(this.dailyButton.y - CORNER_STACK_GAP);
    this.chefsCaption.setY(this.dailyCaption.y - CORNER_STACK_GAP);
    this.shopButton.setY(this.dailyButton.y - CORNER_STACK_GAP);
    this.shopCaption.setY(this.dailyCaption.y - CORNER_STACK_GAP);
  }

  // Autosave, plus a save whenever the game goes to the background. When it comes back,
  // the time it spent paused is paid out like offline time.
  private setUpSaving(): void {
    const save = () => void this.saveGame();
    let hiddenAt = 0;
    const onHidden = () => {
      hiddenAt = Date.now();
      save();
      void notifications.schedule(this.economy);
    };
    const onVisible = () => {
      void notifications.cancel();
      if (hiddenAt > 0 && !this.payOffline(offlineReward(this.economy, hiddenAt, Date.now()))) this.maybeOpenDaily();
      hiddenAt = 0;
    };
    this.time.addEvent({ delay: AUTOSAVE_MS, loop: true, callback: save });
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);
    this.game.events.on(Phaser.Core.Events.VISIBLE, onVisible);
    window.addEventListener('pagehide', save);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden);
      this.game.events.off(Phaser.Core.Events.VISIBLE, onVisible);
      window.removeEventListener('pagehide', save);
    });
  }

  // Returns whether the welcome-back dialog opened (the daily rewards then wait for it to close).
  private payOffline(reward: OfflineReward): boolean {
    // The clock kept running for Rush, cooldowns and the lab, whether or not anything was earned.
    const doneBefore = finishedResearch(this.economy);
    passTime(this.economy, reward.secondsAway);
    if (reward.amount <= 0) return false;
    if (reward.secondsAway < WELCOME_BACK_MIN_SECONDS) {
      earn(this.economy, reward.amount);
      return false;
    }
    const doneAway = finishedResearch(this.economy).filter((id) => !doneBefore.includes(id));
    doneAway.forEach((id) => this.announcedResearch.add(id));
    new WelcomeBackModal(
      this,
      reward,
      UI_DEPTH + 100,
      (multiplier) => {
        earn(this.economy, reward.amount * multiplier);
        void this.saveGame();
        this.celebrateCollect();
        this.refreshUi();
        this.time.delayedCall(DAILY_AFTER_WELCOME_MS, () => this.maybeOpenDaily());
      },
      () => showRewardedAd('offlineDouble'),
      doneAway.map((id) => researchName(id)),
    );
    return true;
  }

  // A returning player sees the daily rewards once a day, on their own, when a new reward is
  // ready. Not before the first tip is seen, so the very first minutes stay about the restaurant.
  private maybeOpenDaily(): void {
    if (!this.unlocked.has('daily')) return;
    if (!dailyRewardReady(this.economy.daily, dayNumber(Date.now()))) return;
    this.openDaily();
  }

  private openDaily(): void {
    if (this.dailyModal?.active) return;
    refreshDaily(this.economy, dayNumber(Date.now()));
    const grant = <T extends GrantedReward>(granted: T | null) => {
      if (granted) {
        void this.saveGame();
        this.refreshUi();
      }
      return granted;
    };
    this.dailyModal = new DailyModal(
      this,
      () => this.economy,
      {
        claimReward: (multiplier) => grant(claimDailyReward(this.economy, dayNumber(Date.now()), multiplier)),
        watchAd: () => showRewardedAd('dailyDouble'),
        claimTask: (index) => grant(claimTask(this.economy, index)),
        claimChest: () => {
          const granted = grant(claimChest(this.economy));
          if (granted) {
            this.noteCards(granted.cards);
            this.announceTasks(granted.finished);
          }
          return granted;
        },
        claimWeeklyTask: (index) => {
          const granted = grant(claimWeeklyTask(this.economy, index));
          if (granted) this.noteCards(granted.cards);
          return granted;
        },
        claimWeeklyChest: () => {
          const granted = grant(claimWeeklyChest(this.economy));
          if (granted) this.noteCards(granted.cards);
          return granted;
        },
        saveStreak: () =>
          this.watchAd('streakSave', () => {
            saveStreak(this.economy, dayNumber(Date.now()));
          }),
      },
      UI_DEPTH + 100,
    );
  }

  // Counts progress on today's and this week's tasks and announces the ones it finishes.
  private track(kind: TaskKind, amount = 1): void {
    this.announceTasks(recordTask(this.economy, kind, amount));
  }

  private announceTasks(tasks: DailyTask[]): void {
    for (const task of tasks) {
      const weekly = this.economy.daily.weeklyTasks.includes(task);
      audio.play('unlock', 0.7);
      this.note(t(weekly ? 'banner.weeklyTaskDone' : 'banner.taskDone', { task: taskLabel(task, weekly) }));
    }
  }

  // A Lab row's button: collect a finished project, or start a new one.
  private pressResearch(id: ResearchId): void {
    const slot = researchSlot(this.economy, id);
    if (slot && slot.remaining <= 0) {
      if (!collectResearch(this.economy, id)) return;
      this.announcedResearch.delete(id);
      this.celebrate(t('banner.researched', { name: researchName(id), level: this.economy.lab.levels[id] }), PALETTE.success);
    } else if (slot) {
      if (canSpeedUpResearch(this.economy, id)) this.offerResearchSpeedUp(id);
      return;
    } else {
      if (!startResearch(this.economy, id)) return;
      this.celebratePurchase();
      this.track('research');
      // The first project is the moment a reminder makes sense, so the permission is asked then.
      void notifications.askOnce();
    }
    this.panel.pulseResearch(id);
    void this.saveGame();
    this.refreshUi();
  }

  // Projects that finish while the player is in the game get a short announcement.
  private announceResearch(): void {
    for (const id of finishedResearch(this.economy)) {
      if (this.announcedResearch.has(id)) continue;
      this.announcedResearch.add(id);
      audio.play('look');
      this.note(t('banner.researchDone', { name: researchName(id) }));
    }
  }

  private createAdButtons(): void {
    const caption = (x: number) =>
      this.add
        .text(x, 0, '', {
          fontFamily: FONT,
          fontSize: '26px',
          fontStyle: 'bold',
          color: toCss(PALETTE.cream),
          stroke: toCss(PALETTE.ink),
          strokeThickness: 6,
        })
        .setOrigin(0.5)
        .setDepth(UI_DEPTH);
    // Vertical positions are set in layout().
    const rushX = GAME_WIDTH - HUD_MARGIN - AD_BUTTON.width / 2;
    this.rushButton = new Button(this, rushX, 0, AD_BUTTON.width, AD_BUTTON.height, () => this.offerRush(), 'ad');
    this.rushButton.setLabel(`${ADS.rushMultiplier}x`).setDepth(UI_DEPTH);
    this.rushCaption = caption(rushX);

    // Daily rewards: a gift on a glossy square with a red "!" when something waits to be collected.
    const leftX = HUD_MARGIN + DAILY_BUTTON / 2;
    [this.dailyButton, this.dailyBadge] = this.cornerButton(leftX, giftIcon(this), BUTTON_STYLES.toggle.face, () => this.openDaily());
    this.dailyCaption = caption(leftX).setText(t('daily.button'));
    // The chef collection above it, and the shop above Rush.
    [this.chefsButton, this.chefsBadge] = this.cornerButton(leftX, chefHatIcon(this), 0xec7a3c, () => this.openChefs());
    this.chefsCaption = caption(leftX).setText(t('chefs.button'));
    [this.shopButton, this.shopBadge] = this.cornerButton(rushX, shopIcon(this), 0xb05fd0, () => this.openShop());
    this.shopTimer = this.add.text(0, DAILY_BUTTON / 2 - 4, '', { ...outlined(22), backgroundColor: '#c0392b', padding: { x: 8, y: 2 } }).setOrigin(0.5).setVisible(false);
    this.shopButton.add(this.shopTimer);
    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.refreshOfferBadge() });
    this.shopCaption = caption(rushX).setText(t('shop.button'));
  }

  // A glossy square with an icon and a red "!" badge (hidden), in a room corner.
  private cornerButton(
    x: number,
    icon: string,
    color: number,
    onPress: () => void,
  ): [Phaser.GameObjects.Container, Phaser.GameObjects.Container] {
    const face = this.add.image(0, 0, glossyButton(this, DAILY_BUTTON, DAILY_BUTTON, { face: color })).setScale(1 / ART_RES);
    const image = this.add.image(0, -5, icon).setScale(1 / ART_RES);
    const dot = this.add.circle(0, 0, 20, PALETTE.pomegranate).setStrokeStyle(4, 0xffffff);
    const mark = this.add.text(0, -2, '!', outlined(28)).setOrigin(0.5);
    const badge = this.add.container(DAILY_BUTTON / 2 - 8, -DAILY_BUTTON / 2 + 8, [dot, mark]).setVisible(false);
    this.tweens.add({ targets: badge, scale: 1.18, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const button = this.add.container(x, 0, [face, image, badge]).setDepth(UI_DEPTH);
    button.setSize(DAILY_BUTTON, DAILY_BUTTON).setInteractive({ useHandCursor: true });
    button.on('pointerdown', () => {
      audio.unlock();
      audio.play('click');
      this.tweens.add({ targets: button, scale: 0.92, duration: 60, yoyo: true });
      onPress();
    });
    return [button, badge];
  }

  private openChefs(): void {
    if (this.chefsModal?.active) return;
    this.chefsModal = new ChefsModal(this, () => this.economy, (id) => this.levelUpChef(id), (id) => this.putOnDuty(id), () => this.watchChefCardAd(), UI_DEPTH + 100);
  }

  private levelUpChef(id: ChefId): boolean {
    if (!levelUpChef(this.economy, id)) return false;
    const level = this.economy.chefs.levels[id];
    const name = chefName(id);
    banner(this, BANNER_Y, level === 1 ? t('chefs.joined', { name }) : t('chefs.leveled', { name, level }), PALETTE.success, UI_DEPTH + 151);
    void this.saveGame();
    this.refreshUi();
    return true;
  }

  // A free chef card for an ad (then a cooldown). The button in the chef collection is the offer.
  private watchChefCardAd(): void {
    if (!canUseChefCardAd(this.economy)) return;
    void this.watchAd('chefCard', () => {
      const cards = useChefCardAd(this.economy);
      if (cards <= 0) return;
      audio.play('coin');
      this.note(t('chefs.cardNote', { count: cards }));
    });
  }

  // The player puts a recruited chef in charge of the kitchen.
  private putOnDuty(id: ChefId): boolean {
    if (this.economy.chefs.dutyChef === id || !setDutyChef(this.economy, id)) return false;
    this.note(t('chefs.dutyNote', { name: chefName(id) }));
    void this.saveGame();
    this.refreshUi();
    return true;
  }

  // The red "!" on the chefs button; the button hops when a chef can be recruited or leveled up.
  private refreshChefs(): void {
    const attention = chefsNeedAttention(this.economy);
    this.chefsBadge.setVisible(attention);
    if (attention && this.chefsAttention === false) {
      this.tweens.add({ targets: this.chefsButton, scale: 1.2, duration: 160, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
    }
    this.chefsAttention = attention;
    this.chefsModal?.render();
    this.pantryModal?.render();
  }

  // --- Pantry (GDD 6j) -----------------------------------------------------------------------

  private openPantry(): void {
    if (this.pantryModal?.active) return;
    this.pantryModal = new PantryModal(
      this,
      () => this.economy,
      { restock: () => this.restockPantry(), adRestock: () => this.watchPantryRestock(), upgrade: () => this.upgradeSupplier(), toggleAuto: () => this.toggleAutoOrder() },
      UI_DEPTH + 100,
    );
  }

  // Fills the pantry: a supplier's van brings the crate. The first one is free (the starter crate).
  private restockPantry(): void {
    const starter = !this.economy.pantry.starterUsed;
    if (!restock(this.economy)) return;
    void this.saveGame();
    this.panel.pulsePantry();
    audio.play('buy', 0.8);
    this.note(starter ? t('pantry.starter') : t('pantry.restocked', { time: tDurationShort(PANTRY.suppliers[this.economy.pantry.supplier].capacitySeconds) }));
    this.view.deliverPantry();
    this.refreshUi();
  }

  // A free restock for an ad: the same van and feedback as a paid one.
  private watchPantryRestock(): void {
    if (!canAdRestock(this.economy)) return;
    void this.watchAd('pantryRestock', () => {
      if (!adRestock(this.economy)) return;
      this.panel.pulsePantry();
      audio.play('buy', 0.8);
      this.note(t('pantry.restocked', { time: tDurationShort(PANTRY.suppliers[this.economy.pantry.supplier].capacitySeconds) }));
      this.view.deliverPantry();
    });
  }

  private upgradeSupplier(): void {
    if (!buySupplier(this.economy)) return;
    void this.saveGame();
    this.panel.pulsePantry();
    this.celebratePurchase();
    this.note(t('pantry.upgraded', { name: t(`supplier.${this.economy.pantry.supplier}` as TranslationKey) }));
    this.refreshUi();
  }

  private toggleAutoOrder(): void {
    if (!setAutoOrder(this.economy, !this.economy.pantry.autoOrder)) return;
    void this.saveGame();
    this.refreshUi();
  }

  // With auto-order the pantry never runs dry; a van now and then shows the supplier at work.
  private updateAutoVan(seconds: number): void {
    if (!pantryUnlocked(this.economy) || !autoOrderActive(this.economy) || !this.open) return;
    this.autoVanCountdown -= seconds;
    if (this.autoVanCountdown > 0) return;
    this.autoVanCountdown = AUTO_VAN_SECONDS;
    this.view.deliverPantry();
  }

  // Tells the player about new chef cards.
  private noteCards(count: number): void {
    // Cards are granted silently until the chefs button is revealed.
    if (count <= 0 || !this.shown.has('chefs')) return;
    this.note(t('chefs.cardNote', { count }));
  }

  private openShop(tab: 'specials' | 'packs' = 'specials'): void {
    if (this.shopModal?.active) return;
    this.shopModal = new ShopModal(
      this,
      () => this.economy,
      store.prices(),
      { buy: (id) => this.buyProduct(id), restore: () => this.restorePurchases() },
      UI_DEPTH + 100,
      tab,
    );
  }

  private async buyProduct(id: ProductId): Promise<void> {
    const outcome = await store.purchase(id);
    if (!this.sys.isActive()) return;
    if (outcome.result === 'failed') this.note(t('shop.failed'));
    if (outcome.result !== 'purchased') return;
    if (!isConsumable(id)) {
      this.applyPurchase(id);
      return;
    }
    // Without a token the purchase is found (with its token) among the unconsumed ones.
    if (outcome.token) await this.settleConsumable(id, outcome.token);
    else await this.syncConsumables();
  }

  private productName(id: ProductId): string {
    const keys: Record<ProductId, TranslationKey> = {
      no_ads: 'shop.noAds.name',
      golden_kitchen: 'shop.golden.name',
      starter_pack: 'shop.starter.name',
      franchise_kit: 'shop.kit.name',
      chef_cards_small: 'shop.cardsSmall.name',
      chef_cards_big: 'shop.cardsBig.name',
      rush_day: 'shop.rushDay.name',
      cash_crate: 'shop.cash.name',
    };
    return t(keys[id]);
  }

  // Thanks the player for a purchase: banner, confetti, the cash that came in and the chef cards.
  private thankForPurchase(id: ProductId, granted: GrantedPurchase): void {
    audio.play('celebrate');
    banner(this, BANNER_Y, t('shop.thanks', { name: this.productName(id) }), PALETTE.success, UI_DEPTH + 151);
    confetti(this, GAME_WIDTH / 2, BANNER_Y + 40, UI_DEPTH + 151);
    if (granted.money > 0) floatingText(this, GAME_WIDTH / 2, BANNER_Y + 160, `+${formatNumber(granted.money)}`, PALETTE.saffron, 64, UI_DEPTH + 151);
    this.noteCards(granted.cards);
    void this.saveGame();
    this.refreshUi();
    this.shopModal?.render();
    this.refreshOfferBadge();
  }

  // Gives what a one-time purchase contains (once) and thanks the player.
  private applyPurchase(id: OneTimeId): boolean {
    const granted = grantPurchase(this.economy, id);
    if (!granted) return false;
    adPolicy.removed = adsRemoved(this.economy);
    this.thankForPurchase(id, granted);
    return true;
  }

  // A consumable purchase went through: pay it out once (its token is remembered in the save), save, and only then consume it in
  // the store so it can be bought again. A purchase whose token was paid out already (the app was closed before it was
  // consumed) is only consumed.
  private async settleConsumable(id: ConsumableId, token: string): Promise<boolean> {
    let granted = false;
    if (!tokenGranted(this.economy, token)) {
      const payout = grantConsumable(this.economy, id);
      rememberToken(this.economy, token);
      granted = true;
      this.thankForPurchase(id, payout);
      await this.saveGame();
    }
    await store.consume(token);
    return granted;
  }

  // Unconsumed consumable purchases of the store (found at start-up, or on "Restore purchases"): pay out what was not paid out,
  // then consume them. Returns how many were paid out now (null: the store could not be asked).
  private async syncConsumables(): Promise<number | null> {
    const pending = await store.pendingConsumables();
    if (!pending || !this.sys.isActive()) return null;
    let paid = 0;
    for (const purchase of pending) {
      if (await this.settleConsumable(purchase.id, purchase.token)) paid++;
      if (!this.sys.isActive()) break;
    }
    return paid;
  }

  // Products the store says the player owns but the save does not have (bought before a
  // reinstall, or a purchase that completed later) are granted now.
  private async syncPurchases(): Promise<void> {
    const owned = await store.owned();
    if (!owned || !this.sys.isActive()) return;
    owned.forEach((id) => this.applyPurchase(id));
    await this.syncConsumables();
  }

  private async restorePurchases(): Promise<void> {
    const owned = await store.owned();
    if (!this.sys.isActive()) return;
    if (owned === null) {
      this.note(t('shop.failed'));
      return;
    }
    const before = this.economy.purchases;
    const fresh = owned.filter((id) => !before[id]);
    owned.forEach((id) => this.applyPurchase(id));
    const paid = (await this.syncConsumables()) ?? 0;
    this.note(t(owned.length > 0 || paid > 0 || fresh.length > 0 ? 'shop.restored' : 'shop.nothingToRestore'));
  }

  // While the franchise kit offer runs the shop button carries a red dot and the time left (hours, then minutes and seconds).
  private refreshOfferBadge(): void {
    if (!this.shopBadge) return;
    const now = Date.now();
    const on = franchiseOfferActive(this.economy, now);
    this.shopBadge.setVisible(on);
    this.shopTimer.setVisible(on);
    if (!on) return;
    const left = franchiseOfferSeconds(this.economy, now);
    this.shopTimer.setText(left >= 3600 ? `${Math.ceil(left / 3600)}h` : countdownText(left).slice(2));
  }

  // After the first franchise, once the perk is picked and nothing else is up: the limited kit offer pops up once.
  private maybeOfferKit(attempt = 0): void {
    if (!franchiseOfferActive(this.economy, Date.now()) || this.seenHints.includes(OFFER_HINT) || this.offerModal?.active) return;
    if (this.anyModalOpen() || textBusy()) {
      if (attempt < 20) this.time.delayedCall(1500, () => this.maybeOfferKit(attempt + 1));
      return;
    }
    this.addHint(OFFER_HINT);
    this.showOffer();
  }

  private showOffer(): void {
    this.offerModal = new OfferModal(
      this,
      () => this.economy,
      store.prices().then((prices) => prices.franchise_kit),
      UI_DEPTH + 100,
      () => void this.buyProduct('franchise_kit'),
      () => void this.saveGame(),
    );
  }

  // The red "!" on the daily button; the button hops when something new is ready.
  private refreshDaily(): void {
    const day = dayNumber(Date.now());
    if (refreshDaily(this.economy, day)) this.dailyModal?.render();
    const attention = dailyNeedsAttention(this.economy.daily, day);
    this.dailyBadge.setVisible(attention);
    if (attention && this.dailyAttention === false) {
      this.tweens.add({ targets: this.dailyButton, scale: 1.2, duration: 160, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
    }
    this.dailyAttention = attention;
  }

  private refreshAdButtons(): void {
    const rush = this.economy.rushSeconds;
    this.rushButton.setButtonStyle(canActivateRush(this.economy) ? BUTTON_STYLES.buy : BUTTON_STYLES.disabled, canActivateRush(this.economy));
    this.rushCaption.setText(rush > 0 ? tDuration(rush) : t('ads.rushCaption'));
    this.rushButton.setLabel(`${ADS.rushMultiplier}x`, !adPolicy.removed);
    this.rushCaption.setColor(toCss(rush > 0 ? PALETTE.saffron : PALETTE.cream));
    // The "+" turns grey while the time skip cools down and bounces once when it is ready again.
    const ready = this.economy.timeSkipCooldown <= 0;
    if (ready !== this.plusReady) {
      const [face] = this.plusButton.list as Phaser.GameObjects.Image[];
      face.setTexture(glossyButton(this, PLUS_SIZE, PLUS_SIZE, { face: ready ? BUTTON_STYLES.go.face : BUTTON_STYLES.disabled.face }));
      if (ready && this.plusReady === false) {
        this.tweens.add({ targets: this.plusButton, scale: 1.25, duration: 180, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
      }
      this.plusReady = ready;
    }
  }

  private offerRush(): void {
    if (!canActivateRush(this.economy)) return;
    const offer = {
      title: t('ads.rushTitle'),
      body: adText('ads.rushBody', { hours: ADS.rushSeconds / 3600, max: ADS.rushMaxSeconds / 3600 }),
      reward: `${ADS.rushMultiplier}x`,
    };
    new AdOfferModal(this, offer, UI_DEPTH + 100, () =>
      this.watchAd('rush', () => {
        activateRush(this.economy);
        this.celebrate(t('banner.rush', { multiplier: ADS.rushMultiplier }), PALETTE.success);
      }),
    );
  }

  private offerTimeSkip(): void {
    const cooldown = this.economy.timeSkipCooldown;
    if (cooldown > 0) {
      floatingText(this, this.plusButton.x - 60, this.plusButton.y + 70, t('ads.timeSkipWait', { time: tDuration(cooldown) }), PALETTE.cream, 34);
      return;
    }
    const offer = {
      title: t('ads.timeSkipTitle'),
      body: adText('ads.timeSkipBody', { hours: ADS.timeSkipSeconds / 3600 }),
      reward: `+${formatNumber(timeSkipAmount(this.economy))}`,
      rewardIcon: 'coin',
    };
    new AdOfferModal(this, offer, UI_DEPTH + 100, () =>
      this.watchAd('timeSkip', () => {
        const amount = useTimeSkip(this.economy);
        if (amount <= 0) return;
        floatingText(this, GAME_WIDTH / 2, BANNER_Y + 120, `+${formatNumber(amount)}`, PALETTE.saffron, 64);
        this.celebrateCollect();
      }),
    );
  }

  // Staff help: free levels for a section (an ad, then a cooldown).
  private offerStaffHelp(id: SectionId): void {
    const levels = staffHelpLevels(this.economy, id);
    if (levels <= 0) return;
    const section = t(`section.${id}` as TranslationKey);
    const offer = {
      title: t('staff.title'),
      body: adText('staff.body', { section }),
      reward: t('staff.reward', { levels }),
    };
    new AdOfferModal(this, offer, UI_DEPTH + 100, () => {
      // Another offer may have been used meanwhile.
      if (staffHelpLevels(this.economy, id) <= 0) return;
      void this.watchAd('staffHelp', () => {
        const hired = useStaffHelp(this.economy, id);
        if (hired <= 0) return;
        this.panel.pulseSection(id);
        this.celebrate(t('banner.staffHelp', { levels: hired, section: t(`section.${id}` as TranslationKey) }), PALETTE.success);
      });
    });
  }

  private offerResearchSpeedUp(id: ResearchId): void {
    const offer = {
      title: t('ads.labTitle'),
      body: adText('ads.labBody', { name: researchName(id) }),
      reward: t('ads.labReward', { time: tDuration(Math.ceil(researchSpeedUpSeconds(this.economy, id))) }),
    };
    // A second offer left open (or a project collected meanwhile) must not play an ad for nothing.
    new AdOfferModal(this, offer, UI_DEPTH + 100, () => {
      if (!canSpeedUpResearch(this.economy, id)) return;
      void this.watchAd('labSpeedUp', () => {
        if (!speedUpResearch(this.economy, id)) return;
        this.panel.pulseResearch(id);
        this.celebrate(t('banner.labSpedUp', { name: researchName(id) }), PALETTE.success);
      });
    });
  }

  // Plays a rewarded ad and grants the reward only if it was watched to the end.
  // Resolves whether the reward was granted.
  private async watchAd(placement: AdPlacement, grant: () => void): Promise<boolean> {
    const watched = await showRewardedAd(placement);
    if (!watched || !this.sys.isActive()) return false;
    grant();
    void this.saveGame();
    this.refreshUi();
    return true;
  }

  // Counts down play time to the next VIP guest while none is in the room.
  private updateVip(seconds: number): void {
    // Guests do not come while the restaurant is closed.
    if (this.view.hasVip || !this.open) return;
    this.vipCountdown -= seconds;
    if (this.vipCountdown > 0) return;
    this.vipCountdown = nextVipGap(Math.random(), this.economy);
    void this.view.spawnVip(ADS.vipStaySeconds);
    audio.play('vip');
  }

  private offerVip(at: Point): void {
    const tip = vipTip(this.economy);
    const offer = {
      title: t('ads.vipTitle'),
      body: adText('ads.vipBody'),
      reward: `+${formatNumber(tip)}`,
      rewardIcon: 'coin',
    };
    new AdOfferModal(
      this,
      offer,
      UI_DEPTH + 100,
      async () => {
        const granted = await this.watchAd('vip', () => {
          earn(this.economy, tip);
          this.track('vip');
          floatingText(this, at.x, at.y - 80, `+${formatNumber(tip)}`, PALETTE.saffron, 56, ROOM_FX_DEPTH);
          this.celebrateCollect();
        });
        void this.view.dismissVip(granted);
      },
      () => void this.view.dismissVip(false),
    );
  }

  // --- Scene events -----------------------------------------------------------------------

  // Counts down play time to the next event, then runs it. Events wait while the player is
  // still in the first tips, or busy with the daily rewards or the world map.
  private updateEvent(seconds: number): void {
    const event = this.event;
    this.edgeCues.setMusician(event?.kind === 'musician' && event.ready ? this.view.busker.spot : null);
    if (!event) {
      if (!this.seenHints.includes(GUIDE_DISH) && !this.forcedEvent) return;
      if (!this.open || this.dailyModal?.active || this.scene.isActive('WorldMap')) return;
      this.eventCountdown -= seconds;
      if (this.eventCountdown <= 0) this.startEvent();
      this.renderEventBar();
      return;
    }
    // The rain's clock runs at full rain only (the fade in and out are extra).
    if (event.kind === 'rain' && this.view.rain.intensity < 1) {
      this.renderEventBar();
      return;
    }
    // The street musician's clock starts when the busker has walked in.
    if (event.kind === 'musician' && !event.ready) {
      event.ready = this.view.busker.ready;
      this.renderEventBar();
      return;
    }
    event.left -= seconds;
    if (event.kind === 'critic') {
      if (criticProgress(this.economy, event.start, event.target) >= 1) this.finishCritic(true);
      else if (event.left <= 0) this.finishCritic(false);
    } else if (event.kind === 'tourBus') {
      event.sinceTap += seconds * 1000;
      if (event.sinceTap > EVENTS.tourBus.comboResetMs) event.taps = 0;
      if (event.left <= 0) this.finishBus();
    } else if (event.kind === 'musician') {
      if (event.left <= 0) this.finishMusician();
    } else if (event.kind === 'rain') {
      if (event.left <= 0) this.finishRain();
    } else {
      earn(this.economy, festivalBonusPerSecond(this.economy, event.dish) * seconds);
      if (event.left <= 0) this.finishFestival();
    }
    this.renderEventBar();
  }

  private startEvent(): void {
    let kind = this.forcedEvent ?? pickEvent(this.economy, Math.random(), this.lastEvent);
    this.forcedEvent = null;
    const target = kind === 'critic' ? criticTarget(this.economy) : null;
    if (kind === 'critic' && target === null) kind = 'tourBus';
    this.lastEvent = kind;
    if (kind === 'critic' && target !== null) {
      this.event = { kind, left: EVENTS.critic.seconds, start: throughput(this.economy).customersPerSecond, target };
      void this.view.spawnCritic();
      this.celebrate(t('event.critic.banner'), PALETTE.tileBlue);
      // Point at what to do: the busiest section's row in the panel.
      this.time.delayedCall(1200, () => this.panel.focusSection(throughput(this.economy).bottleneck));
    } else if (kind === 'tourBus') {
      this.event = { kind, left: EVENTS.tourBus.seconds, taps: 0, sinceTap: 0, tips: 0 };
      this.view.spawnTourists();
      audio.play('vip');
      this.celebrate(t('event.bus.banner'), PALETTE.saffronDark);
    } else if (kind === 'rain') {
      this.event = { kind, left: EVENTS.rain.seconds, sheltered: 0, tips: 0 };
      this.view.rain.begin();
      audio.setDucked(true);
      this.celebrate(t('event.rain.banner'), PALETTE.tileBlue);
      // The pavement in front of the door is where it happens: scroll there if it is out of view.
      if (!this.room.shows(RAIN_FOCUS, 120)) this.room.panTo(RAIN_FOCUS);
    } else if (kind === 'musician') {
      this.event = { kind, left: EVENTS.musician.seconds, ready: false, streak: 0, caught: 0, tips: 0 };
      const left = this.room.toWorld({ x: 0, y: 0 }).x;
      const right = this.room.toWorld({ x: GAME_WIDTH, y: 0 }).x;
      void this.view.busker.start(left, right);
      audio.setDucked(true);
      audio.play('vip');
      this.celebrate(t('event.musician.banner'), PALETTE.tileBlue);
      // Out of view: scroll to the busker.
      if (!this.room.shows(this.view.busker.spot, 120)) this.room.panTo(this.view.busker.spot);
    } else {
      const dish = pickFestivalDish(this.economy, Math.random());
      this.event = { kind: 'festival', left: EVENTS.festival.seconds, dish };
      this.celebrate(
        t('event.festival.banner', { dish: this.dishName(dish), multiplier: EVENTS.festival.priceMultiplier }),
        PALETTE.success,
      );
    }
  }

  private endEvent(): void {
    this.event = null;
    this.eventCountdown = nextEventGap(Math.random(), this.economy);
    this.renderEventBar();
  }

  private finishCritic(success: boolean): void {
    void this.view.dismissCritic(success);
    this.endEvent();
    if (success) {
      const cards = grantReview(this.economy);
      void this.saveGame();
      this.celebrate(
        t('event.critic.success', {
          bonus: Math.round((EVENTS.critic.reviewMultiplier - 1) * 100),
          time: tDurationShort(reviewDuration(this.economy)),
        }),
        PALETTE.success,
      );
      this.noteCards(cards);
    } else {
      this.note(t('event.critic.fail'));
    }
    this.refreshUi();
  }

  // A tap while the tour bus is here: a tip that grows with the combo.
  private tapForBus(at: Point): void {
    const event = this.event;
    if (event?.kind !== 'tourBus') return;
    event.taps++;
    event.sinceTap = 0;
    const combo = busCombo(event.taps);
    const tip = payBusTip(this.economy, combo);
    event.tips += tip;
    this.view.cheerTourist();
    floatingText(this, at.x + 40, at.y - 90, `+${formatNumber(tip)}`, PALETTE.cream, 34 + combo * 4, ROOM_FX_DEPTH);
    if (combo > busCombo(event.taps - 1)) {
      audio.play('unlock', 0.8);
      floatingText(this, at.x, at.y - 160, t('event.bus.combo', { combo }), PALETTE.saffron, 64, ROOM_FX_DEPTH);
    }
  }

  private finishBus(): void {
    const event = this.event;
    if (event?.kind !== 'tourBus') return;
    this.view.dismissTourists();
    this.endEvent();
    const tips = event.tips;
    if (tips < baseIncomePerSecond(this.economy) * BUS_OFFER_MIN_SECONDS) {
      this.note(t('event.bus.over'));
      return;
    }
    void this.saveGame();
    const offer = {
      title: t('event.bus.doneTitle'),
      body: adText('event.bus.doneBody', { amount: formatNumber(tips), multiplier: EVENTS.tourBus.adMultiplier }),
      reward: `+${formatNumber(tips * (EVENTS.tourBus.adMultiplier - 1))}`,
      rewardIcon: 'coin',
    };
    new AdOfferModal(this, offer, UI_DEPTH + 100, () =>
      this.watchAd('busDouble', () => {
        earn(this.economy, tips * (EVENTS.tourBus.adMultiplier - 1));
        this.celebrateCollect();
      }),
    );
  }

  // A caught note: the next note of the city's tune, a tip that grows with the streak and a coin to the HUD.
  private tapForNote(place: Point): void {
    const event = this.event;
    if (event?.kind !== 'musician') return;
    event.streak++;
    event.caught++;
    const tip = payNoteTip(this.economy, event.streak);
    event.tips += tip;
    const multiplier = noteStreakMultiplier(event.streak);
    audio.busk(cityConfig(this.economy.city).id, event.streak - 1);
    floatingText(this, place.x + 30, place.y - 30, `+${formatNumber(tip)}`, PALETTE.cream, 34 + multiplier * 4, ROOM_FX_DEPTH);
    if (multiplier > noteStreakMultiplier(event.streak - 1)) {
      audio.play('unlock', 0.8);
      floatingText(this, place.x, place.y - 100, t('event.musician.streak', { combo: multiplier }), PALETTE.saffron, 60, ROOM_FX_DEPTH);
    }
    this.flyCoinToHud(this.room.toScreen(place));
  }

  private finishMusician(): void {
    const event = this.event;
    if (event?.kind !== 'musician') return;
    void this.view.busker.finish();
    audio.setDucked(false);
    this.endEvent();
    const tips = event.tips;
    if (tips <= 0) {
      this.note(t('event.musician.over'));
      return;
    }
    void this.saveGame();
    const offer = {
      title: t('event.musician.doneTitle'),
      body: adText('event.musician.doneBody', { amount: formatNumber(tips), multiplier: EVENTS.musician.adMultiplier }),
      reward: `+${formatNumber(tips * (EVENTS.musician.adMultiplier - 1))}`,
      rewardIcon: 'coin',
    };
    // Let the bow and the applause be seen first.
    this.time.delayedCall(1600, () => {
      new AdOfferModal(this, offer, UI_DEPTH + 100, () =>
        this.watchAd('musicianDouble', () => {
          earn(this.economy, tips * (EVENTS.musician.adMultiplier - 1));
          this.celebrateCollect();
        }),
      );
    });
  }

  // The umbrella service: a tapped soaked passer-by gets an umbrella, tips and joins the line (or walks on dry).
  private tapForShelter(person: Person): void {
    const at = { x: person.x, y: person.y - 90 * person.scaleX };
    const tip = payShelterTip(this.economy);
    const event = this.event;
    if (event?.kind === 'rain') {
      event.sheltered++;
      event.tips += tip;
    }
    this.view.shelter(person);
    audio.play('coin');
    sparkle(this, at.x, at.y, 0x9bd4f0, ROOM_FX_DEPTH);
    floatingText(this, at.x + 20, at.y - 40, `+${formatNumber(tip)}`, PALETTE.cream, 40, ROOM_FX_DEPTH);
    this.flyCoinToHud(this.room.toScreen(at));
  }

  private finishRain(): void {
    const event = this.event;
    if (event?.kind !== 'rain') return;
    this.view.rain.end();
    audio.setDucked(false);
    this.endEvent();
    if (event.sheltered > 0) {
      void this.saveGame();
      this.note(t('event.rain.over', { count: event.sheltered, amount: formatNumber(event.tips) }));
    } else {
      this.note(t('event.rain.overNone'));
    }
  }

  private finishFestival(): void {
    this.endEvent();
    this.note(t('event.festival.over'));
  }

  // Extra income from a running festival.
  private festivalBonus(): number {
    return this.event?.kind === 'festival' ? festivalBonusPerSecond(this.economy, this.event.dish) : 0;
  }

  private dishName(index: number): string {
    return t(`dish.${cityConfig(this.economy.city).dishes[index]}` as TranslationKey);
  }

  // The event card: the running event, else a good review that is still boosting income.
  private renderEventBar(): void {
    const view = this.eventView();
    if (view) this.eventBar.show(view);
    else this.eventBar.hide();
  }

  private eventView(): EventView | null {
    const event = this.event;
    const timer = (left: number) => tDuration(Math.max(0, Math.ceil(left)));
    if (event?.kind === 'critic') {
      const progress = criticProgress(this.economy, event.start, event.target);
      return {
        icon: 'star',
        iconSize: 60,
        title: t('event.critic.title'),
        // Rounded up, so reaching the number shown always satisfies the critic.
        detail: t('event.critic.detail', { target: event.target >= 10 ? formatNumber(Math.ceil(event.target)) : (Math.ceil(event.target * 100) / 100).toFixed(2) }),
        progress,
        barColor: progress >= 1 ? 0x4fb030 : 0x2f88a8,
        timer: timer(event.left),
      };
    }
    if (event?.kind === 'tourBus') {
      return {
        icon: 'coin',
        iconSize: 60,
        title: t('event.bus.title'),
        detail: t('event.bus.detail', { combo: busCombo(Math.max(1, event.taps)), amount: formatNumber(event.tips) }),
        progress: event.left / EVENTS.tourBus.seconds,
        barColor: 0xf0a020,
        timer: timer(event.left),
      };
    }
    if (event?.kind === 'musician') {
      const combo = noteStreakMultiplier(Math.max(1, event.streak));
      return {
        icon: noteBubbleTexture(this),
        iconSize: 66,
        title: t('event.musician.title'),
        detail:
          event.caught === 0
            ? t('event.musician.hint')
            : t('event.musician.detail', { streak: event.streak, combo, amount: formatNumber(event.tips) }),
        progress: event.left / EVENTS.musician.seconds,
        barColor: 0x9a5fd0,
        timer: timer(event.left),
      };
    }
    if (event?.kind === 'rain') {
      return {
        icon: dropBubbleTexture(this),
        iconSize: 66,
        title: t('event.rain.title'),
        detail:
          event.sheltered === 0
            ? t('event.rain.hint')
            : t('event.rain.detail', { count: event.sheltered, amount: formatNumber(event.tips) }),
        progress: event.left / EVENTS.rain.seconds,
        barColor: 0x2f88a8,
        timer: timer(event.left),
      };
    }
    if (event?.kind === 'festival') {
      const dishId = cityConfig(this.economy.city).dishes[event.dish];
      return {
        icon: dishIcon(this, dishId, DISH_COLORS[event.dish]),
        iconSize: 70,
        title: t('event.festival.title', { city: this.cityName(this.economy.city) }),
        detail: t('event.festival.detail', { dish: this.dishName(event.dish), multiplier: EVENTS.festival.priceMultiplier }),
        progress: event.left / EVENTS.festival.seconds,
        barColor: 0x4fb030,
        timer: timer(event.left),
      };
    }
    if (this.economy.reviewSeconds > 0) {
      return {
        icon: 'star',
        iconSize: 60,
        title: t('event.review.title'),
        detail: t('event.review.detail', { multiplier: EVENTS.critic.reviewMultiplier }),
        progress: this.economy.reviewSeconds / EVENTS.critic.reviewSeconds,
        barColor: 0x4fb030,
        timer: timer(this.economy.reviewSeconds),
      };
    }
    return null;
  }

  private celebrateCollect(): void {
    confetti(this, GAME_WIDTH / 2, BANNER_Y + 200);
    for (let i = 0; i < 8; i++) {
      this.time.delayedCall(i * 60, () =>
        this.flyCoinToHud({ x: GAME_WIDTH / 2 + Phaser.Math.Between(-200, 200), y: Phaser.Math.Between(700, 900) }),
      );
    }
  }

  // The light of the day, the street's pace and the chip; a banner when a rush starts.
  private updateDay(seconds: number, factor: number): void {
    this.daySince += seconds;
    if (this.daySince < DAY_REFRESH_SECONDS) return;
    this.daySince = 0;
    const info = dayInfo(this.economy);
    const open = this.open !== false;
    this.view.setDay(info.fraction);
    this.view.setStreetBusyness(open ? Math.max(0.8, 1 + (factor - 1) * 0.8) : 0.5);
    const rush = isRushPhase(info.phase);
    const left = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
    const clock = clockText(info.fraction);
    if (open) {
      this.dayChip.render({
        icon: info.phase === 'dinner' ? 'sunset' : 'sun',
        title: t(`day.${info.phase}` as TranslationKey),
        subtitle: rush
          ? t('day.leftShort', { clock, time: left(info.secondsLeft) })
          : t('day.inShort', { clock, time: left(info.secondsToRush) }),
        rush,
      });
    } else {
      // Closed (or opening late): the staff cleans once the last guest has left.
      const percent = Math.floor(this.economy.cleanProgress * 100);
      const waiting = this.economy.cleanProgress <= 0 && this.view.guestsInside > 0;
      this.dayChip.render({
        icon: info.phase === 'closed' ? 'moon' : 'sun',
        title: t(info.phase === 'closed' ? 'day.closed' : 'day.openingLate'),
        subtitle: t(waiting ? 'day.closing' : 'day.cleaning', { percent }),
        rush: info.phase !== 'closed',
      });
    }
    if (info.phase === this.lastPhase) return;
    this.lastPhase = info.phase;
    if (!rush) return;
    audio.play('look', 0.7);
    banner(this, BANNER_Y, t(info.phase === 'lunch' ? 'banner.lunchRush' : 'banner.dinnerRush'), info.phase === 'lunch' ? PALETTE.saffronDark : PALETTE.tileBlue);
  }

  // Tapping the chip while the restaurant is closed offers the night crew; otherwise it shows the day strip.
  private tapDayChip(): void {
    if (this.open === false && canCallNightCrew(this.economy)) this.offerNightCrew();
    else this.toggleDayStrip();
  }

  // Night crew (an ad, once per day): the cleaning is done and the doors open right now.
  private offerNightCrew(): void {
    const offer = { title: t('ads.nightTitle'), body: adText('ads.nightBody'), reward: t('ads.nightReward') };
    new AdOfferModal(this, offer, UI_DEPTH + 100, () => {
      if (!canCallNightCrew(this.economy)) return;
      void this.watchAd('nightCrew', () => callNightCrew(this.economy));
    });
  }

  // The doors open or close: the sign on the door, and a banner (not for the state at the start).
  private setOpen(open: boolean): void {
    const first = this.open === null;
    this.open = open;
    this.view.setClosedSign(open ? null : t('day.closed').toUpperCase());
    audio.setNight(!open);
    if (first) return;
    // The first closing explains the night in its banner (no separate note: one line at a time).
    const explain = !open && !this.seenHints.includes(GUIDE_NIGHT);
    if (!open) this.showReceipt();
    if (explain) {
      this.addHint(GUIDE_NIGHT);
      void this.saveGame();
    }
    audio.play(open ? 'unlock' : 'look', 0.7);
    banner(this, BANNER_Y, t(open ? 'banner.open' : explain ? 'guide.night' : 'banner.closed'), open ? PALETTE.success : PALETTE.tileBlue);
  }

  // Closing time: the slip with the day's books (the live income since the last closing, split into
  // revenue and expenses). A slip still on screen is replaced; nothing is shown for an empty day.
  private showReceipt(): void {
    const earned = this.dayEarned;
    this.dayEarned = 0;
    if (earned <= 0) return;
    this.receipt?.destroy();
    const receipt = dayReceipt(earned, this.economy);
    if (receipt.gross < 1) return;
    const slip = new DayReceipt(this, 20, this.dayChip.y + 56, receipt, () => {
      if (this.receipt === slip) this.receipt = null;
    }).setDepth(FX_DEPTH - 2);
    this.receipt = slip;
    audio.play('coin', 0.6);
  }

  // The day at a glance under the chip; it closes after a few seconds or on the next tap.
  private toggleDayStrip(): void {
    if (this.dayStrip?.active) {
      this.dayStrip.close();
      this.dayStrip = null;
      return;
    }
    const strip = new DayStrip(this, 20 + 330, this.dayChip.y + 50, () => dayInfo(this.economy).fraction).setDepth(FX_DEPTH - 1);
    this.dayStrip = strip;
    const close = () => {
      if (this.dayStrip === strip) this.dayStrip = null;
      if (strip.active) strip.close();
    };
    this.time.delayedCall(DAY_STRIP_MS, close);
    // Any other tap closes it (a tap on the chip itself toggles it above).
    this.time.delayedCall(50, () => this.input.once('pointerdown', close));
  }

  // Called every frame; delta is milliseconds since the previous frame.
  update(time: number, delta: number): void {
    this.clockMs += delta;
    this.dayEarned += advanceTime(this.economy, delta / 1000);
    // The day goes on while the game is open; a rush or the night changes the entrance's arrivals and
    // with them the income (offline earnings do not see it).
    advanceDay(this.economy, delta / 1000);
    // Closed: once the last guest has left the staff cleans, and the doors open when it is done.
    const cleaning = !isOpen(this.economy) && this.view.guestsInside === 0;
    if (cleaning) advanceCleaning(this.economy, delta / 1000);
    this.view.setHousekeeping(isOpen(this.economy), openProgress(dayFraction(this.economy.dayTime)), cleaning, this.economy.cleanProgress, cleanSeconds(this.economy));
    const open = isOpen(this.economy);
    if (open !== this.open) this.setOpen(open);
    // No guests arrive while closed, but the room keeps its normal rates for the guests still inside.
    // The rain shower: its look and sound follow its intensity, and the sheltering guests multiply the entrance's arrivals
    // like a rush does (live only: offline earnings ignore it).
    const rain = this.view.rain;
    const topLeft = this.room.toWorld({ x: this.room.screenRect.x, y: this.room.screenRect.y });
    const bottomRight = this.room.toWorld({ x: this.room.screenRect.right, y: this.room.screenRect.bottom });
    rain.update(time, delta, this.rainView.setTo(topLeft.x, topLeft.y, bottomRight.x - topLeft.x, bottomRight.y - topLeft.y));
    this.view.setWeather(rain.intensity);
    audio.setRain(rain.intensity);
    const dayFactor = dayArrivalMultiplier(this.economy) * rainArrivalFactor(rain.intensity);
    const viewFactor = dayFactor > 0 ? dayFactor : 1;
    const dayBonus = dayBonusPerSecond(this.economy, dayFactor) * (delta / 1000);
    earn(this.economy, dayBonus);
    this.dayEarned += dayBonus;
    this.updateDay(delta / 1000, dayFactor);
    this.track('playTime', delta / 1000);
    this.room.update(delta);
    this.updateVip(delta / 1000);
    this.updateEvent(delta / 1000);
    this.updateBus(delta / 1000);
    this.updateCatering(delta / 1000);
    this.updateBarista(delta / 1000);
    this.updateSignature(delta / 1000);
    // The coffee rush brings more passers-by to the cafe in the morning.
    this.view.cafe.rush = Math.max(1, cafeFactorNow(this.economy, dayFactor));
    this.edgeCues.update(delta, time);
    this.updateAutoVan(delta / 1000);
    const flow = throughput(this.economy, viewFactor);
    // Couriers get the whole kitchen while the dining room is closed.
    const delivery = deliveryFlow(this.economy, dayFactor);
    const income = { dineIn: incomeBreakdown(this.economy, viewFactor).dineIn, delivery: incomeBreakdown(this.economy, dayFactor).delivery };
    const boost = boostMultiplier(this.economy);
    this.view.update(
      {
        dutyChef: this.economy.chefs.dutyChef,
        rates: sectionRates(this.economy, viewFactor),
        arrivalSurge: dayFactor > 1 ? 1 + (dayFactor - 1) * RUSH_SURGE_SHARE : dayFactor,
        levels: this.economy.sectionLevels,
        customersPerSecond: flow.customersPerSecond,
        // Diners pay the dining room's share at the cashier, couriers the delivery share.
        incomePerSecond: income.dineIn * boost + this.festivalBonus(),
        bottleneck: flow.bottleneck,
        menu: this.economy.dishLevels.flatMap((level, i) => (level > 0 ? [i] : [])),
        delivery: {
          level: this.economy.deliveryLevel,
          courierRate: delivery.courierRate,
          ordersPerSecond: delivery.ordersPerSecond,
          incomePerSecond: income.delivery * boost,
        },
        parking: { level: this.economy.parkingLevel, valet: this.economy.valet, wings: this.economy.wings, carShare: arrivals(this.economy).carShare },
        busStopLevel: this.economy.busStopLevel,
        hubLevel: this.economy.hubLevel,
        cafeLevel: this.economy.cafeLevel,
        bakeryLevel: this.economy.bakeryLevel,
        farmLevel: this.economy.farmLevel,
        farmUnlocked: canOpenFarm(this.economy),
        schoolLevel: this.economy.schoolLevel,
        schoolShare: classShare(this.economy),
        schoolGraduated: schoolGraduated(this.economy),
        schoolUnlocked: canOpenSchool(this.economy),
        pantry: { open: pantryUnlocked(this.economy), share: autoOrderActive(this.economy) ? 1 : pantryShare(this.economy) },
        terrace: { level: this.economy.terraceLevel, rate: terraceRate(this.economy), roofBar: this.economy.roofBar },
      },
      time,
      delta,
    );

    this.sincePanelRefresh += delta;
    if (this.sincePanelRefresh >= PANEL_REFRESH_MS) {
      this.sincePanelRefresh = 0;
      this.refreshUi();
    } else {
      this.moneyText.setText(formatNumber(this.economy.money, 0));
    }
  }

  // Pressing the restaurant either drags the view sideways or, if the finger did not move,
  // earns a tip; tips matter most before the restaurant runs itself.
  private createTapArea(): void {
    const area = this.add
      .zone(WORLD.left, WORLD.top - ROOM_MARGIN, WORLD.right - WORLD.left, WORLD.bottom - WORLD.top + ROOM_MARGIN * 2)
      .setOrigin(0)
      .setInteractive();
    area.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.room.startPress(pointer));
    this.room.tapArea = area;
  }

  // A tap tips and, on a part of the restaurant, opens its upgrades; elsewhere it closes the drawer.
  private tapRoom(at: Point, screen: Point): void {
    // A note of the street musician: catching it tips and plays the next note of the tune.
    const note = this.view.busker.catchAt(at);
    if (note) {
      this.tapForNote(note);
      return;
    }
    // A soaked passer-by in the rain: the umbrella service.
    const soaked = this.view.soakedAt(at);
    if (soaked) {
      this.tapForShelter(soaked);
      return;
    }
    // A catering order waits on the hub: tapping the hub takes it.
    if (this.view.hub.hasOrder && this.view.hub.covers(at)) {
      sparkle(this, at.x, at.y, PALETTE.saffron, ROOM_FX_DEPTH);
      this.offerCatering();
      return;
    }
    // The signature plate waits over the chef on duty: tapping the chef opens it; otherwise a tap on the chef shows the name tag.
    if (this.view.headChef.covers(at)) {
      if (this.view.headChef.hasPlate) {
        sparkle(this, at.x, at.y, PALETTE.saffron, ROOM_FX_DEPTH);
        this.serveSignature();
        return;
      }
      this.view.headChef.poke();
    }
    // A Barista special waits over the cafe: tapping the shop takes it.
    if (this.view.cafe.hasSpecial && this.view.cafe.covers(at)) {
      sparkle(this, at.x, at.y, PALETTE.saffron, ROOM_FX_DEPTH);
      this.offerBarista();
      return;
    }
    // A graduated class waits over the cooking school: tapping the school opens the graduation dialog.
    if (this.view.school.hasGraduates && this.view.school.covers(at)) {
      sparkle(this, at.x, at.y, PALETTE.saffron, ROOM_FX_DEPTH);
      this.offerSchool();
      return;
    }
    if (this.view.school.isOpen && this.view.school.covers(at)) this.view.school.poke();
    // The urban farm: the farmer hops with a basket bubble.
    if (this.view.farm.isOpen && this.view.farm.covers(at)) this.view.farm.poke();
    // The partner bakery: the baker hops with a puff of flour (the panel row opens below as for any spot).
    if (this.view.bakery.isOpen && this.view.bakery.covers(at)) this.view.bakery.poke();
    // The street vendor: a wave and a snack, nothing more.
    if (this.view.vendor.covers(at)) {
      this.view.vendor.poke();
      return;
    }
    const spot = spotAt(at);
    if (spot) this.panel.showSpot(spot);
    else this.panel.close();
    const amount = tap(this.economy);
    this.track('taps');
    if (this.event?.kind === 'tourBus') this.tapForBus(at);
    audio.play('tap');
    sparkle(this, at.x, at.y, PALETTE.saffron, ROOM_FX_DEPTH);
    floatingText(this, at.x, at.y - 40, `+${formatNumber(amount)}`, PALETTE.saffron, 38, ROOM_FX_DEPTH);
    this.flyCoinToHud(screen);
  }

  private buySection(id: SectionId): void {
    const level = this.economy.sectionLevels[id];
    const bought = buySectionLevels(this.economy, id, this.panel.buyAmount);
    if (bought === 0) return;
    this.track('upgrades', bought);
    void this.saveGame();
    this.panel.pulseSection(id);
    this.celebratePurchase();
    this.announceSectionLevels(id, level);
    this.refreshUi();
  }

  // A new look or a milestone reached by going from level `from` to the current level.
  private announceSectionLevels(id: SectionId, from: number): void {
    const before = milestonesReached(from);
    const lookBefore = styleTier(from);
    if (styleTier(this.economy.sectionLevels[id]) > lookBefore) {
      // The section gets a new look: make sure the player sees it.
      this.note(t(`look.${id}` as TranslationKey));
      audio.play('look');
      const anchor = SECTION_ANCHORS[id];
      if (!this.room.shows(anchor, 0)) this.room.panTo(anchor);
    } else if (milestonesReached(this.economy.sectionLevels[id]) > before) {
      const name = t(`section.${id}` as TranslationKey);
      this.note(t('banner.milestone', { name, bonus: MILESTONE_BONUS.section }));
    }
  }

  // Opening delivery is celebrated and the room scrolls to the counter where couriers will come.
  private buyDelivery(): void {
    const level = this.economy.deliveryLevel;
    const bought = buyDeliveryLevels(this.economy, this.panel.buyAmount);
    if (bought === 0) return;
    void this.saveGame();
    this.panel.pulseDelivery();
    if (level === 0) {
      this.celebrate(t('banner.deliveryOpen'), PALETTE.success);
      if (!this.room.shows(DELIVERY_SIGN, 0)) this.room.panTo(DELIVERY_SIGN);
    } else {
      this.track('upgrades', bought);
      this.celebratePurchase();
      if (milestonesReached(this.economy.deliveryLevel) > milestonesReached(level)) {
        this.note(t('banner.milestone', { name: t('row.delivery'), bonus: MILESTONE_BONUS.section }));
      }
    }
    this.refreshUi();
  }

  // Opening the lot and valet service are celebrated and the room scrolls to the lot.
  private buyParking(): void {
    const level = this.economy.parkingLevel;
    const bought = buyParkingLevels(this.economy, this.panel.buyAmount);
    if (bought === 0) return;
    void this.saveGame();
    this.panel.pulseParking();
    if (level === 0) {
      this.celebrate(t('banner.parkingOpen'), PALETTE.success);
      if (!this.room.shows(PARKING_ANCHOR, 0)) this.room.panTo(PARKING_ANCHOR);
    } else {
      this.track('upgrades', bought);
      this.celebratePurchase();
      if (milestonesReached(this.economy.parkingLevel) > milestonesReached(level)) {
        this.note(t('banner.milestone', { name: t('row.parking'), bonus: MILESTONE_BONUS.section }));
      }
    }
    this.refreshUi();
  }

  private buyValet(): void {
    if (!buyValet(this.economy)) return;
    void this.saveGame();
    this.parkingModal?.pulseValet();
    this.celebrate(t('banner.valet'), PALETTE.success);
    this.refreshUi();
  }

  // A parking wing: the lot beside the first one opens (the left one first); the camera shows it after the dialog.
  private buyParkingWing(id: WingId): void {
    if (!buyWing(this.economy, id)) return;
    void this.saveGame();
    this.parkingModal?.pulseWing(id);
    this.celebrate(t('banner.wingOpen'), PALETTE.success);
    this.refreshUi();
  }

  // The parking row opens a dialog with the valet service and the two wings.
  private openParking(): void {
    if (this.parkingModal) return;
    this.parkingModal = new ParkingModal(
      this,
      () => this.economy,
      UI_DEPTH + 100,
      () => this.buyValet(),
      (id) => this.buyParkingWing(id),
      () => {
        this.parkingModal = null;
      },
    );
  }

  // Renting the cafe plot is celebrated and the room scrolls to it; the first Barista special comes soon.
  private buyCafe(): void {
    const level = this.economy.cafeLevel;
    const bought = buyCafeLevels(this.economy, this.panel.buyAmount);
    if (bought === 0) return;
    void this.saveGame();
    this.panel.pulseCafe();
    if (level === 0) {
      this.celebrate(t('banner.cafeOpen'), PALETTE.success);
      this.barista = newBarista();
      this.room.panTo(CAFE_ANCHOR);
    } else {
      this.track('upgrades', bought);
      this.celebratePurchase();
      if (milestonesReached(this.economy.cafeLevel) > milestonesReached(level)) {
        this.note(t('banner.milestone', { name: t('row.cafe'), bonus: MILESTONE_BONUS.section }));
      }
    }
    this.refreshUi();
  }

  // Opening the cooking school is celebrated and the room scrolls to it; the first class has begun.
  private buySchool(): void {
    const level = this.economy.schoolLevel;
    const bought = buySchoolLevels(this.economy, this.panel.buyAmount);
    if (bought === 0) return;
    void this.saveGame();
    this.panel.pulseSchool();
    if (level === 0) {
      this.celebrate(t('banner.schoolOpen'), PALETTE.success);
      this.room.panTo(SCHOOL_ANCHOR);
    } else {
      this.track('upgrades', bought);
      this.celebratePurchase();
    }
    this.refreshUi();
  }

  // A class has graduated: the dialog shows the chef cards it brings, to collect plainly or doubled after an ad.
  private offerSchool(): void {
    if (!schoolGraduated(this.economy) || this.schoolModal) return;
    const modal = new SchoolModal(this, cardsPerClass(this.economy.schoolLevel), UI_DEPTH + 100, (doubled) => {
      this.schoolModal = null;
      if (doubled && !adPolicy.removed) void this.watchAd('schoolDouble', () => this.collectSchool(true));
      else this.collectSchool(doubled);
    });
    this.schoolModal = modal;
    modal.once(Phaser.GameObjects.Events.DESTROY, () => {
      if (this.schoolModal === modal) this.schoolModal = null;
    });
  }

  // Cooking school: an ad halves the time left on the running class (once per class).
  private offerSchoolSpeedUp(): void {
    if (!canSpeedUpClass(this.economy)) return;
    const offer = {
      title: t('ads.schoolTitle'),
      body: adText('ads.schoolBody'),
      reward: t('ads.schoolReward', { time: tDuration(Math.ceil(classSpeedUpSeconds(this.economy))) }),
    };
    new AdOfferModal(this, offer, UI_DEPTH + 100, () => {
      if (!canSpeedUpClass(this.economy)) return;
      void this.watchAd('schoolSpeedUp', () => {
        if (!speedUpClass(this.economy)) return;
        this.panel.pulseSchool();
        this.celebrate(t('banner.schoolSpedUp'), PALETTE.success);
      });
    });
  }

  // The graduates' chef cards go to the pool and the next class starts.
  private collectSchool(doubled: boolean): void {
    const cards = collectClass(this.economy, doubled);
    if (cards <= 0) return;
    audio.play('coin');
    const at = this.view.school.bubblePoint;
    confetti(this, at.x, at.y + 160, ROOM_FX_DEPTH);
    floatingText(this, at.x, at.y + 40, `+${cards}`, PALETTE.saffron, 64, ROOM_FX_DEPTH);
    this.note(t('school.collected', { cards }));
    void this.saveGame();
    this.refreshUi();
  }

  // Opening the urban farm is celebrated and the room scrolls to it; the first crate goes out soon.
  private buyFarm(): void {
    const level = this.economy.farmLevel;
    const bought = buyFarmLevels(this.economy, this.panel.buyAmount);
    if (bought === 0) return;
    void this.saveGame();
    this.panel.pulseFarm();
    if (level === 0) {
      this.celebrate(t('banner.farmOpen'), PALETTE.success);
      this.room.panTo(FARM_ANCHOR);
    } else {
      this.track('upgrades', bought);
      this.celebratePurchase();
    }
    this.refreshUi();
  }

  // Opening the bakery partnership is celebrated and the room scrolls to it; the first tray goes out soon.
  private buyBakery(): void {
    const level = this.economy.bakeryLevel;
    const bought = buyBakeryLevels(this.economy, this.panel.buyAmount);
    if (bought === 0) return;
    void this.saveGame();
    this.panel.pulseBakery();
    if (level === 0) {
      this.celebrate(t('banner.bakeryOpen'), PALETTE.success);
      this.room.panTo(BAKERY_ANCHOR);
    } else {
      this.track('upgrades', bought);
      this.celebratePurchase();
    }
    this.refreshUi();
  }

  // The chef on duty's signature plate: now and then while the doors are open the chef raises a glowing cloche over
  // their head and it waits 30 seconds (no penalty if nobody taps it). Never offline, no ad.
  private updateSignature(seconds: number): void {
    const { headChef } = this.view;
    const duty = this.economy.chefs.dutyChef;
    if (duty !== this.lastDuty) {
      // A new chef in charge starts the timetable over.
      this.lastDuty = duty;
      headChef.showPlate(false);
      if (duty === null || this.signature.secondsLeft > 0) this.signature = newSignature();
    }
    const open = this.open === true;
    // The plate goes home with the restaurant's closing.
    if (!open && this.signature.secondsLeft > 0) {
      this.signature.secondsLeft = 0;
      headChef.showPlate(false);
    }
    const event = stepSignature(this.signature, seconds, open, duty !== null);
    if (event === 'appeared') {
      headChef.showPlate(true);
      audio.play('unlock', 0.8);
    } else if (event === 'expired') headChef.showPlate(false);
  }

  // The plate is opened: coins fly to the HUD and the chef makes a happy hop.
  private serveSignature(): void {
    if (!takeSignature(this.signature)) return;
    const payout = signaturePayout(this.economy);
    earn(this.economy, payout);
    this.dayEarned += payout;
    audio.play('coin');
    const at = this.view.headChef.platePoint;
    void this.view.headChef.openPlate();
    confetti(this, at.x, at.y + 120, ROOM_FX_DEPTH);
    floatingText(this, at.x, at.y - 10, `+${formatNumber(payout)}`, PALETTE.saffron, 64, ROOM_FX_DEPTH);
    for (let i = 0; i < 6; i++) this.time.delayedCall(i * 90, () => this.flyCoinToHud(this.room.toScreen({ x: at.x + Phaser.Math.Between(-60, 60), y: at.y + 200 })));
    this.note(t('chef.signature.served'));
    void this.saveGame();
    this.refreshUi();
  }

  // The cafe's Barista special: now and then while the doors are open a glowing cup pops over the shop, and
  // is gone again after 45 seconds if nobody serves it (no penalty).
  private updateBarista(seconds: number): void {
    const cafe = this.view.cafe;
    if (this.economy.cafeLevel <= 0) {
      if (cafe.hasSpecial) cafe.showSpecial(false);
      return;
    }
    const event = stepBarista(this.barista, seconds, this.open === true);
    if (event === 'appeared') {
      cafe.showSpecial(true);
      audio.play('unlock', 0.8);
    } else if (event === 'expired') {
      cafe.showSpecial(false);
      this.baristaModal?.destroy();
      this.baristaModal = null;
    }
    // The edge pointer shows a catering order first, then the special.
    if (!this.catering.order) {
      this.edgeAnchor = CAFE_ANCHOR;
      this.edgeCues.setOrder(this.barista.secondsLeft > 0 ? cafe.specialPoint : null);
    } else this.edgeAnchor = HUB_ANCHOR;
  }

  // Tapping the special: serve it for the plain tip, or watch an ad first and get twice as much.
  private offerBarista(): void {
    if (this.barista.secondsLeft <= 0 || this.baristaModal) return;
    const payout = baristaPayout(this.economy, adPolicy.removed);
    const modal = new BaristaModal(this, `+${formatNumber(payout)}`, UI_DEPTH + 100, (doubled) => {
      this.baristaModal = null;
      if (doubled && !adPolicy.removed) void this.watchAd('cafeDouble', () => this.serveBarista(true));
      else this.serveBarista(doubled);
    });
    this.baristaModal = modal;
    modal.once(Phaser.GameObjects.Events.DESTROY, () => {
      if (this.baristaModal === modal) this.baristaModal = null;
    });
  }

  // The latte is served: the foam heart rises, coins fly and the tip comes in.
  private serveBarista(doubled: boolean): void {
    if (!takeBarista(this.barista)) return;
    const payout = baristaPayout(this.economy, doubled);
    earn(this.economy, payout);
    this.dayEarned += payout;
    audio.play('coin');
    const at = this.view.cafe.specialPoint;
    this.view.cafe.showSpecial(false);
    this.edgeCues.setOrder(null);
    void this.view.cafe.serveSpecial();
    confetti(this, at.x, at.y + 200, ROOM_FX_DEPTH);
    floatingText(this, at.x, at.y + 60, `+${formatNumber(payout)}`, PALETTE.saffron, 64, ROOM_FX_DEPTH);
    for (let i = 0; i < 6; i++) this.time.delayedCall(i * 90, () => this.flyCoinToHud(this.room.toScreen({ x: at.x + Phaser.Math.Between(-60, 60), y: at.y + 220 })));
    this.note(t('barista.served'));
    void this.saveGame();
    this.refreshUi();
  }

  // Opening the terrace is celebrated and the room scrolls up to it; the roof bar likewise.
  private buyTerrace(): void {
    const level = this.economy.terraceLevel;
    const bought = buyTerraceLevels(this.economy, this.panel.buyAmount);
    if (bought === 0) return;
    void this.saveGame();
    this.panel.pulseTerrace();
    if (level === 0) {
      this.celebrate(t('banner.terraceOpen'), PALETTE.success);
      if (!this.room.shows(TERRACE_ANCHOR, 0)) this.room.panTo(TERRACE_ANCHOR);
    } else {
      this.track('upgrades', bought);
      this.celebratePurchase();
      if (milestonesReached(this.economy.terraceLevel) > milestonesReached(level)) {
        this.note(t('banner.milestone', { name: t('row.terrace'), bonus: MILESTONE_BONUS.section }));
      }
    }
    this.refreshUi();
  }

  // A savings tier lowers the running costs: a small celebration, no scene change.
  private buySavings(id: SavingsId): void {
    if (!buySavings(this.economy, id)) return;
    void this.saveGame();
    this.savingsModal?.pulse(id);
    this.savingsModal?.refresh(this.economy);
    this.track('upgrades', 1);
    this.celebratePurchase();
    this.refreshUi();
  }

  private buyRoofBar(): void {
    if (!buyRoofBar(this.economy)) return;
    void this.saveGame();
    this.panel.pulseRoofBar();
    this.celebrate(t('banner.roofBar'), PALETTE.success);
    if (!this.room.shows(TERRACE_ANCHOR, 0)) this.room.panTo(TERRACE_ANCHOR);
    this.refreshUi();
  }

  // Opening the stop is celebrated, the room scrolls to it and the first bus comes soon.
  private buyBusStop(): void {
    const level = this.economy.busStopLevel;
    const bought = buyBusStopLevels(this.economy, this.panel.buyAmount);
    if (bought === 0) return;
    void this.saveGame();
    this.panel.pulseBusStop();
    if (level === 0) {
      this.celebrate(t('banner.busStopOpen', { minutes: Math.round(BUS_STOP.intervalSeconds / 60) }), PALETTE.success);
      this.busCountdown = Math.min(this.busCountdown, FIRST_BUS_SECONDS);
      if (!this.room.shows(BUS_STOP_ANCHOR, 0)) this.room.panTo(BUS_STOP_ANCHOR);
    } else {
      this.track('upgrades', bought);
      this.celebratePurchase();
      if (milestonesReached(this.economy.busStopLevel) > milestonesReached(level)) {
        this.note(t('banner.milestone', { name: t('row.busStop'), bonus: MILESTONE_BONUS.section }));
      }
    }
    this.refreshUi();
  }

  // Opening the hub is celebrated and the room scrolls to it; the first catering order comes soon.
  private buyHub(): void {
    const level = this.economy.hubLevel;
    const bought = buyHubLevels(this.economy, this.panel.buyAmount);
    if (bought === 0) return;
    void this.saveGame();
    this.panel.pulseHub();
    if (level === 0) {
      this.celebrate(t('banner.hubOpen'), PALETTE.success);
      this.catering = newCatering();
      this.room.panTo(HUB_ANCHOR);
    } else {
      this.track('upgrades', bought);
      this.celebratePurchase();
      if (milestonesReached(this.economy.hubLevel) > milestonesReached(level)) {
        this.note(t('banner.milestone', { name: t('row.hub'), bonus: MILESTONE_BONUS.section }));
      }
    }
    this.refreshUi();
  }

  // The savings tracks live in a dialog of their own (one row in the Expand tab opens it).
  private openSavings(): void {
    if (this.savingsModal) return;
    this.savingsModal = new SavingsModal(
      this,
      () => this.economy,
      UI_DEPTH + 100,
      (id) => this.buySavings(id),
      () => {
        this.savingsModal = null;
      },
    );
  }

  // The hub's catering board: an order every few minutes while the doors are open, gone again after a
  // minute if nobody sends the convoy (no penalty).
  private updateCatering(seconds: number): void {
    if (this.economy.hubLevel <= 0) {
      if (this.catering.order) {
        this.catering.order = null;
        this.view.hub.showOrder(null);
      }
      this.edgeCues.setOrder(null);
      return;
    }
    const event = stepCatering(this.catering, seconds, this.open === true);
    if (event === 'appeared' && this.catering.order) {
      this.view.hub.showOrder(this.catering.order.flavor);
      audio.play('unlock', 0.8);
    } else if (event === 'expired') {
      this.view.hub.showOrder(null);
      this.cateringModal?.destroy();
      this.cateringModal = null;
    }
    this.edgeCues.setOrder(this.catering.order ? this.view.hub.orderPoint : null);
  }

  // Tapping the order: send the convoy for the plain payout, or watch an ad first and get twice as much.
  private offerCatering(): void {
    const order = this.catering.order;
    if (!order || this.cateringModal) return;
    const payout = cateringPayout(this.economy, adPolicy.removed);
    const modal = new CateringModal(this, { flavor: order.flavor, reward: `+${formatNumber(payout)}` }, UI_DEPTH + 100, (doubled) => {
      this.cateringModal = null;
      if (doubled && !adPolicy.removed) {
        void this.watchAd('cateringDouble', () => this.sendConvoy(true));
      } else this.sendConvoy(doubled);
    });
    this.cateringModal = modal;
    modal.once(Phaser.GameObjects.Events.DESTROY, () => {
      if (this.cateringModal === modal) this.cateringModal = null;
    });
  }

  // The convoy leaves with the boxes and the payout comes in: coins, confetti and a banner of scooters.
  private sendConvoy(doubled: boolean): void {
    if (!takeCatering(this.catering)) return;
    const payout = cateringPayout(this.economy, doubled);
    earn(this.economy, payout);
    this.dayEarned += payout;
    audio.play('coin');
    const at = this.view.hub.orderPoint;
    this.view.hub.showOrder(null);
    this.edgeCues.setOrder(null);
    void this.view.hub.sendConvoy(convoySize(this.economy.hubLevel), 8 + Math.random() * 8);
    confetti(this, at.x, at.y + 300, ROOM_FX_DEPTH);
    sparkle(this, at.x, at.y + 200, PALETTE.saffron, ROOM_FX_DEPTH);
    floatingText(this, at.x, at.y + 120, `+${formatNumber(payout)}`, PALETTE.saffron, 64, ROOM_FX_DEPTH);
    for (let i = 0; i < 6; i++) this.time.delayedCall(i * 90, () => this.flyCoinToHud(this.room.toScreen({ x: at.x + Phaser.Math.Between(-60, 60), y: at.y + 260 })));
    this.note(t('catering.sent'));
    void this.saveGame();
    this.refreshUi();
  }

  // The bus timetable: a bus every few minutes while the game is open.
  private updateBus(seconds: number): void {
    if (this.economy.busStopLevel <= 0) return;
    // The timetable waits for the morning.
    if (!this.open) {
      this.view.setBusCountdown(this.busCountdown);
      return;
    }
    this.busCountdown -= seconds;
    if (this.busCountdown <= 0) {
      this.busCountdown = BUS_STOP.intervalSeconds;
      this.view.callBus(() => this.busArrived());
    }
    this.view.setBusCountdown(this.busCountdown);
  }

  // The bus stands at the stop: its riders pay for the free tables at once. Returns how many
  // of them step off on screen.
  private busArrived(): number {
    const at = { x: BUS_STOP_SPOT.x + 60, y: BUS_STOP_SPOT.y - 300 };
    const payout = busPayout(this.economy);
    if (payout <= 0) {
      floatingText(this, at.x, at.y, t('row.seatsFull'), PALETTE.cream, 40, ROOM_FX_DEPTH);
      return 0;
    }
    earn(this.economy, payout);
    audio.play('coin');
    sparkle(this, at.x, at.y + 40, PALETTE.saffron, ROOM_FX_DEPTH);
    floatingText(this, at.x, at.y, `+${formatNumber(payout)}`, PALETTE.saffron, 56, ROOM_FX_DEPTH);
    for (let i = 0; i < 4; i++) this.time.delayedCall(i * 90, () => this.flyCoinToHud(this.room.toScreen(at)));
    return Phaser.Math.Clamp(Math.round(busGroupSize(this.economy) / 4), 1, MAX_BUS_RIDERS_SHOWN);
  }

  private buySafe(): void {
    if (!buySafeLevel(this.economy)) return;
    void this.saveGame();
    this.panel.pulseSafe();
    this.celebratePurchase();
    audio.play('unlock', 0.7);
    this.note(t('banner.safe', { time: tDurationShort(offlineCapSeconds(this.economy)) }));
    this.refreshUi();
  }

  private buyDish(index: number): void {
    const level = this.economy.dishLevels[index];
    const bought = buyDishLevels(this.economy, index, this.panel.buyAmount);
    if (bought === 0) return;
    this.track('dishLevels', bought);
    void this.saveGame();
    this.panel.pulseDish(index);
    this.celebratePurchase();
    const name = t(`dish.${cityConfig(this.economy.city).dishes[index]}` as TranslationKey);
    const newLevel = this.economy.dishLevels[index];
    if (level === 0) {
      this.celebrateNewDish(t('banner.newDish', { name }));
      this.noteCards(CHEF.dishCards);
    } else if (newLevel === DISH_MAX_LEVEL) {
      this.celebrate(t('banner.mastered', { name }), PALETTE.tileBlue);
    } else if (milestonesReached(newLevel) > milestonesReached(level)) {
      this.note(t('banner.milestone', { name, bonus: MILESTONE_BONUS.dish }));
    }
    this.refreshUi();
  }

  // Small sparkle where the player pressed the buy button.
  private celebratePurchase(): void {
    const pointer = this.input.activePointer;
    sparkle(this, pointer.x, pointer.y, 0xffffff);
  }

  // Big moments (new dish, new city, Rush...): a banner with confetti.
  private celebrate(message: string, color: number = PALETTE.pomegranate): void {
    audio.play('celebrate');
    banner(this, BANNER_Y, message, color);
    confetti(this, GAME_WIDTH / 2, BANNER_Y + 40);
  }

  // A new dish on the menu is the game's main reward: fireworks over the whole screen, under
  // any open dialog, with the banner on top so it stays readable.
  private celebrateNewDish(message: string): void {
    audio.play('celebrate');
    fireworksShow(this, UI_DEPTH + 50, () => audio.play('firework', 0.8));
    banner(this, BANNER_Y, message, PALETTE.success, UI_DEPTH + 51);
  }

  // Small moments (level milestones), which happen often: a short note above the panel.
  private note(message: string): void {
    floatingText(this, GAME_WIDTH / 2, this.panel.y - 150, message, PALETTE.cream, 34);
  }

  // `from` is a screen position.
  private flyCoinToHud(from: Point): void {
    const coin = this.add.image(from.x, from.y, 'coin').setScale(0.6).setDepth(FX_DEPTH);
    this.tweens.add({
      targets: coin,
      x: HUD_COIN.x,
      y: HUD_COIN.y,
      scale: 0.9,
      duration: 550,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        coin.destroy();
        this.bumpHud();
      },
    });
  }

  private bumpHud(): void {
    this.tweens.killTweensOf([this.hudCoin, this.moneyText]);
    this.hudCoin.setScale(1.1);
    this.moneyText.setScale(1);
    this.tweens.add({ targets: this.hudCoin, scale: 1.35, duration: 70, yoyo: true });
    this.tweens.add({ targets: this.moneyText, scale: 1.08, duration: 70, yoyo: true });
  }

  private refreshUi(): void {
    // Like the daily dialog, the staff help ad waits until the first bottleneck tip is seen.
    this.panel.staffHelpAllowed = this.seenHints.includes(GUIDE_DISH);
    this.moneyText.setText(formatNumber(this.economy.money, 0));
    const income = formatNumber(incomePerSecond(this.economy) + dayBonusPerSecond(this.economy) + this.festivalBonus());
    const boost = boostMultiplier(this.economy);
    this.incomeText.setText(
      boost > 1
        ? t('hud.perSecondRush', { amount: income, multiplier: Number(boost.toFixed(2)) })
        : t('hud.perSecond', { amount: income }),
    );
    this.starsText.setText(formatNumber(this.economy.stars, 0));
    this.panel.refresh(this.economy);
    this.savingsModal?.refresh(this.economy);
    this.parkingModal?.refresh(this.economy);
    this.refreshSpotMarkers();
    this.refreshFranchise();
    this.refreshAdButtons();
    this.refreshDaily();
    this.refreshChefs();
    this.refreshGoal();
    this.announceResearch();
    this.checkUnlocks();
    this.guideTick();
    this.pumpCues();
    // New decor pops in when a dish unlocks; a loaded game shows its decor right away.
    this.decor.setStage(menuSize(this.economy), this.decorShown);
    this.decorShown = true;
  }

  private refreshGoal(): void {
    const goal = currentGoal(this.economy);
    if (goal.kind === 'unlockDish') {
      const dish = t(`dish.${cityConfig(this.economy.city).dishes[goal.dish]}` as TranslationKey);
      this.goalBar.render({ label: t('goal.unlockDish', { dish }), progress: goal.progress, iconColor: DISH_COLORS[goal.dish] });
    } else if (goal.kind === 'franchise') {
      this.goalBar.render({ label: t('goal.franchise', { city: this.cityName(this.economy.city + 1) }), progress: 1, iconColor: null });
    } else {
      this.goalBar.render({ label: t('goal.firstStar'), progress: goal.progress, iconColor: null });
    }
  }

  // Tapping the goal card goes to where the goal is done.
  private followGoal(): void {
    const goal = currentGoal(this.economy);
    if (goal.kind === 'unlockDish') this.panel.focusDish(goal.dish);
    else if (goal.kind === 'franchise') this.openFranchise();
    else this.focusBottleneck(throughput(this.economy).bottleneck);
  }

  // The franchise button appears once the whole menu is unlocked and shows the stars on offer.
  private refreshFranchise(): void {
    const ready = canFranchise(this.economy);
    this.franchiseButton.setVisible(ready);
    this.franchiseCaption.setVisible(ready);
    if (ready) this.franchiseButton.setLabel(`+${formatNumber(pendingStars(this.economy), 0)}`);
    if (ready && this.franchiseReady === false) {
      this.celebrate(t('banner.franchiseReady'), PALETTE.success);
      this.tweens.add({ targets: this.franchiseButton, scale: 1.15, duration: 300, yoyo: true, repeat: 3, ease: 'Sine.easeInOut' });
    }
    this.franchiseReady = ready;
  }

  private drawHud(): void {
    // A striped awning across the top, with a scalloped edge hanging over the room.
    this.add.image(0, 0, paintHudAwning(this)).setOrigin(0).setScale(1 / ART_RES).setDepth(UI_DEPTH);

    // Center: money in a dark pill with the coin overlapping its left end, income below.
    this.add.image(GAME_WIDTH / 2 + 20, HUD_COIN.y, counterPill(this, MONEY_PILL.width, MONEY_PILL.height)).setScale(1 / ART_RES).setDepth(UI_DEPTH);
    this.hudCoin = this.add.image(HUD_COIN.x, HUD_COIN.y, 'coin').setScale(1.1).setDepth(UI_DEPTH);
    this.moneyText = this.add
      .text(GAME_WIDTH / 2 + 10, HUD_COIN.y - 2, '0', outlined(58))
      .setOrigin(0.5)
      .setDepth(UI_DEPTH);
    this.incomeText = this.add
      .text(GAME_WIDTH / 2 + 20, 148, '', outlined(32, { color: 0xffe066, stroke: 0x6a1a10 }))
      .setOrigin(0.5)
      .setDepth(UI_DEPTH);

    const plusX = GAME_WIDTH / 2 + 20 + MONEY_PILL.width / 2 - 8;
    const plusFace = this.add.image(0, 0, glossyButton(this, PLUS_SIZE, PLUS_SIZE, { face: BUTTON_STYLES.go.face })).setScale(1 / ART_RES);
    const plusMark = this.add.text(0, -6, '+', outlined(56)).setOrigin(0.5);
    this.plusButton = this.add.container(plusX, HUD_COIN.y, [plusFace, plusMark]).setDepth(UI_DEPTH);
    this.plusButton.setSize(PLUS_SIZE + 20, PLUS_SIZE + 20).setInteractive({ useHandCursor: true });
    this.plusButton.on('pointerdown', () => {
      audio.play('click');
      this.tweens.add({ targets: this.plusButton, scale: 0.9, duration: 70, yoyo: true });
      this.offerTimeSkip();
    });

    // Left: city (opens the world map) and Chef Stars.
    const cityPill = this.add.image(HUD_MARGIN + CITY_PILL.width / 2, 58, counterPill(this, CITY_PILL.width, CITY_PILL.height)).setScale(1 / ART_RES).setDepth(UI_DEPTH);
    const globe = this.add.image(HUD_MARGIN + 18, 58, globeIcon(this)).setScale(1 / ART_RES).setDepth(UI_DEPTH);
    const cityText = this.add
      .text(HUD_MARGIN + 66, 56, this.cityName(this.economy.city), outlined(30))
      .setOrigin(0, 0.5)
      .setDepth(UI_DEPTH);
    cityText.setScale(Math.min(1, (CITY_PILL.width - 76) / cityText.width));
    cityPill.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      audio.play('click');
      this.tweens.add({ targets: [cityPill, globe, cityText], scale: '*=0.94', duration: 70, yoyo: true });
      this.openWorldMap();
    });
    const starsPill = (this.starsPill = this.add
      .image(HUD_MARGIN + STARS_PILL.width / 2 + 10, 132, counterPill(this, STARS_PILL.width, STARS_PILL.height))
      .setScale(1 / ART_RES)
      .setDepth(UI_DEPTH));
    starsPill.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      audio.play('click');
      new PerksModal(this, this.economy.stars, this.economy.perks, UI_DEPTH + 100);
    });
    this.starsIcon = this.add.image(HUD_MARGIN + 18, 130, 'star').setScale(0.85).setDepth(UI_DEPTH);
    this.starsText = this.add
      .text(HUD_MARGIN + 62, 130, '0', outlined(36))
      .setOrigin(0, 0.5)
      .setDepth(UI_DEPTH);

    // Far right: settings gear on a glossy square.
    const gearX = GAME_WIDTH - HUD_MARGIN - GEAR_SIZE / 2;
    const gearBg = this.add.image(gearX, 82, glossyButton(this, GEAR_SIZE, GEAR_SIZE, { face: 0x3d86d8 })).setScale(1 / ART_RES).setDepth(UI_DEPTH);
    const gear = this.add.image(gearX, 78, gearIcon(this)).setScale(0.62).setDepth(UI_DEPTH);
    gearBg.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      audio.unlock();
      audio.play('click');
      this.tweens.add({ targets: gear, angle: gear.angle + 90, duration: 250, ease: 'Quad.easeOut' });
      this.openSettings();
    });

    // Right: franchise button, hidden until the menu is complete.
    this.franchiseButton = new Button(this, gearX - GEAR_SIZE / 2 - 16 - 85, 74, 170, 92, () => this.openFranchise(), 'star');
    this.franchiseButton.setButtonStyle(BUTTON_STYLES.go).setDepth(UI_DEPTH).setVisible(false);
    this.franchiseCaption = this.add
      .text(this.franchiseButton.x, 148, t('franchise.button'), outlined(24))
      .setOrigin(0.5)
      .setDepth(UI_DEPTH)
      .setVisible(false);
  }

  private showPayment(amount: number, at: Point): void {
    if (amount <= 0) return;
    if (this.room.shows(at, 0)) audio.play('coin', 0.35);
    const coin = this.add.image(-34, 0, 'coin').setScale(0.7);
    const text = this.add
      .text(0, 0, `+${formatNumber(amount)}`, {
        fontFamily: FONT,
        fontSize: '42px',
        fontStyle: 'bold',
        color: toCss(PALETTE.saffron),
        stroke: toCss(PALETTE.ink),
        strokeThickness: 8,
      })
      .setOrigin(0, 0.5);
    // A gentle rise and fade; coins only fly to the HUD for the player's own taps.
    const popup = this.add.container(at.x, at.y, [coin, text]).setDepth(ROOM_FX_DEPTH).setScale(0.85);
    this.tweens.add({
      targets: popup,
      y: at.y - 80,
      alpha: 0,
      duration: 1800,
      ease: 'Sine.easeOut',
      onComplete: () => popup.destroy(),
    });
  }
}
