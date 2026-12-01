import Phaser from 'phaser';
import { NAME_MAX, sanitizeName } from '../../core/restaurantName';
import { t } from '../../i18n';
import { audio } from '../audio';
import { FONT, GAME_WIDTH, PALETTE } from '../config';
import { keyboardGuard } from '../keyboardGuard';
import { ART_RES, paintTexture, roundRect, vGradient } from '../view/paint';
import { signPreviewTexture } from '../view/street';
import { BUTTON_STYLES, Button } from './Button';
import { createModalCard, modalText } from './modalCard';
import { plain } from './style';

const CARD_WIDTH = 820;
// The card hangs from the top of the screen so the soft keyboard (the lower half) never covers the field.
const CARD_TOP = 110;
const PREVIEW_SCALE = 1.62;
const FIELD = { width: 560, height: 100, y: 590 };
const DICE = 100;
const DICE_GAP = 20;
const PREVIEW_DEBOUNCE_MS = 120;

// The dialog that names the restaurant: a live preview of the facade's board, a text field, a dice for
// a random suggestion and a confirm button. The field is a real HTML input laid over the canvas (Phaser
// has no text input), moved to the field's place on screen every frame and removed with the dialog.
export class NameModal extends Phaser.GameObjects.Container {
  private readonly field: HTMLInputElement;
  private readonly counter: Phaser.GameObjects.Text;
  private readonly confirm: Button;
  private readonly preview: Phaser.GameObjects.Image;
  private readonly dice: Phaser.GameObjects.Image;
  private readonly suggestions: string[];
  private readonly fieldCenter: { x: number; y: number };
  private previewKey: string;
  private debounce: ReturnType<typeof setTimeout> | undefined;
  private holding = false;
  private closed = false;

  // `initial` fills the field; `cancelable` adds a Close button (renaming later). onConfirm gets the clean name.
  constructor(
    scene: Phaser.Scene,
    depth: number,
    initial: string,
    cancelable: boolean,
    private readonly onConfirm: (name: string) => void,
    onCancel?: () => void,
  ) {
    super(scene, 0, 0);
    const height = cancelable ? 1010 : 890;
    const card = createModalCard(scene, CARD_WIDTH, height, t('name.title'), CARD_TOP);
    const { cx, top } = card;
    this.suggestions = t('name.suggestions')
      .split('|')
      .filter((name) => name !== '');

    const subtitle = modalText(scene, card, CARD_WIDTH, top + 200, t('name.subtitle'), 36, PALETTE.muted);

    // A stretch of the facade behind the preview, so the board reads as it will on the street.
    const wall = scene.add.image(cx, top + 380, paintWall(scene)).setScale(1 / ART_RES);
    this.previewKey = signPreviewTexture(scene, sanitizeName(initial));
    this.preview = scene.add.image(cx, top + 380, this.previewKey).setScale(PREVIEW_SCALE / ART_RES);

    // The field and the dice form one row, centred on the card.
    const rowWidth = FIELD.width + DICE_GAP + DICE;
    this.fieldCenter = { x: cx - rowWidth / 2 + FIELD.width / 2, y: top + FIELD.y };
    this.dice = scene.add.image(0, -4, paintDice(scene)).setScale(1 / ART_RES);
    const diceButton = new Button(scene, cx + rowWidth / 2 - DICE / 2, this.fieldCenter.y, DICE, DICE, () => this.rollDice());
    diceButton.setButtonStyle(BUTTON_STYLES.toggle);
    diceButton.add(this.dice);

    this.counter = scene.add
      .text(this.fieldCenter.x + FIELD.width / 2 - 8, this.fieldCenter.y + FIELD.height / 2 + 26, '', plain(30, PALETTE.muted, true))
      .setOrigin(1, 0.5);

    this.confirm = new Button(scene, cx, top + 775, 620, 110, () => this.submit());
    this.confirm.setLabel(t(cancelable ? 'name.save' : 'name.confirm'));
    const objects: Phaser.GameObjects.GameObject[] = [...card.objects, subtitle, wall, this.preview, diceButton, this.counter, this.confirm];
    if (cancelable) {
      const close = new Button(scene, cx, top + 905, 420, 90, () => {
        this.destroy();
        onCancel?.();
      });
      close.setLabel(t('settings.close')).setButtonStyle(BUTTON_STYLES.disabled);
      objects.push(close);
    }
    this.add(objects);
    this.setDepth(depth);
    scene.add.existing(this);
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 200 });

    this.field = this.createField(initial);
    this.refresh(true);
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.place, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.close, this);
  }

  private createField(initial: string): HTMLInputElement {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = Array.from(initial).slice(0, NAME_MAX).join('');
    input.maxLength = NAME_MAX;
    input.placeholder = t('name.placeholder');
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.autocapitalize = 'words';
    input.enterKeyHint = 'done';
    input.setAttribute('aria-label', t('name.placeholder'));
    Object.assign(input.style, {
      position: 'fixed',
      zIndex: '20',
      boxSizing: 'border-box',
      margin: '0',
      padding: '0 18px',
      textAlign: 'center',
      fontFamily: FONT,
      fontWeight: '600',
      color: '#3a2016',
      background: 'linear-gradient(#fffaf0, #fbe8c8)',
      border: '4px solid #3a2016',
      outline: 'none',
      boxShadow: 'inset 0 3px 0 rgba(255,255,255,0.8), 0 4px 0 rgba(40,20,10,0.25)',
      opacity: '0',
      transition: 'opacity 0.2s',
    });
    input.addEventListener('input', () => {
      // maxLength counts UTF-16 units; the limit is in characters.
      const chars = Array.from(input.value);
      if (chars.length > NAME_MAX) input.value = chars.slice(0, NAME_MAX).join('');
      this.refresh(false);
    });
    input.addEventListener('focus', () => {
      input.style.borderColor = '#2fa4d8';
      if (!this.holding) {
        this.holding = true;
        keyboardGuard.hold();
      }
    });
    input.addEventListener('blur', () => {
      input.style.borderColor = '#3a2016';
      this.letGo();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      this.submit();
    });
    document.body.appendChild(input);
    this.place();
    requestAnimationFrame(() => (input.style.opacity = '1'));
    return input;
  }

  // Puts the field where the card's field is, in screen pixels (the canvas is scaled to fit the window).
  private place = (): void => {
    if (this.closed || !this.field) return;
    const rect = this.scene.game.canvas.getBoundingClientRect();
    const scale = rect.width / GAME_WIDTH;
    const { x, y } = this.fieldCenter;
    const style = this.field.style;
    style.left = `${rect.left + (x - FIELD.width / 2) * scale}px`;
    style.top = `${rect.top + (y - FIELD.height / 2) * scale}px`;
    style.width = `${FIELD.width * scale}px`;
    style.height = `${FIELD.height * scale}px`;
    style.fontSize = `${44 * scale}px`;
    style.borderRadius = `${FIELD.height * scale * 0.32}px`;
    style.borderWidth = `${Math.max(2, 4 * scale)}px`;
  };

  private letGo(): void {
    if (!this.holding) return;
    this.holding = false;
    keyboardGuard.release();
  }

  // The current text, cleaned up (null while there is nothing to show).
  private get typed(): string | null {
    return sanitizeName(this.field.value);
  }

  // Counter, confirm button and (after a pause in typing, or right away) the preview.
  private refresh(immediate: boolean): void {
    this.counter.setText(`${Array.from(this.field.value).length}/${NAME_MAX}`);
    this.confirm.setButtonStyle(this.typed ? BUTTON_STYLES.go : BUTTON_STYLES.disabled, this.typed !== null);
    if (this.debounce !== undefined) clearTimeout(this.debounce);
    if (immediate) this.showPreview();
    else this.debounce = setTimeout(() => this.showPreview(), PREVIEW_DEBOUNCE_MS);
  }

  private showPreview(): void {
    this.debounce = undefined;
    if (this.closed) return;
    const next = signPreviewTexture(this.scene, this.typed);
    if (next === this.previewKey) return;
    this.preview.setTexture(next);
    this.scene.textures.remove(this.previewKey);
    this.previewKey = next;
  }

  private rollDice(): void {
    if (this.suggestions.length === 0) return;
    const others = this.suggestions.filter((name) => name !== this.field.value);
    this.field.value = Phaser.Utils.Array.GetRandom(others.length > 0 ? others : this.suggestions);
    this.refresh(true);
    this.scene.tweens.add({ targets: this.dice, angle: this.dice.angle + 360, duration: 380, ease: 'Cubic.easeOut' });
  }

  private submit(): void {
    const name = this.typed;
    if (!name || this.closed) return;
    audio.play('celebrate');
    this.destroy();
    this.onConfirm(name);
  }

  // Takes the HTML field and the listeners away (also when the scene shuts down under the dialog).
  private close(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.debounce !== undefined) clearTimeout(this.debounce);
    this.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.place, this);
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.close, this);
    this.letGo();
    this.field.remove();
    this.scene.textures.remove(this.previewKey);
  }

  destroy(fromScene?: boolean): void {
    this.close();
    super.destroy(fromScene);
  }
}

// A stretch of stone facade for the preview to hang on, with a thin dark frame.
function paintWall(scene: Phaser.Scene): string {
  const width = 700;
  const height = 190;
  return paintTexture(scene, 'name-preview-wall', width, height, (ctx) => {
    ctx.fillStyle = '#3a2016';
    roundRect(ctx, 0, 0, width, height, 26);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 5, height - 5, [
      [0, '#e8d6b4'],
      [1, '#cdb48a'],
    ]);
    roundRect(ctx, 5, 5, width - 10, height - 10, 22);
    ctx.fill();
    // Stone courses.
    ctx.fillStyle = 'rgba(90,60,30,0.14)';
    for (let y = 40; y < height - 10; y += 46) ctx.fillRect(10, y, width - 20, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(14, 9, width - 28, 3);
  });
}

// A white die showing five.
function paintDice(scene: Phaser.Scene): string {
  const size = 64;
  return paintTexture(scene, 'name-dice', size, size, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    roundRect(ctx, 6, 8, 52, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#3a2016';
    roundRect(ctx, 4, 4, 52, 52, 12);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 7, 53, [
      [0, '#ffffff'],
      [1, '#f0e2c8'],
    ]);
    roundRect(ctx, 7, 7, 46, 46, 9);
    ctx.fill();
    ctx.fillStyle = '#3a2016';
    [
      [18, 18],
      [42, 18],
      [30, 30],
      [18, 42],
      [42, 42],
    ].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 4.6, 0, Math.PI * 2);
      ctx.fill();
    });
  });
}
