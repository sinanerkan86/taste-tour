// The street-food vendor of each city (see StreetVendor.ts and vendorArt.ts): which cart stands on the pavement,
// what it sells, what it steams and how it glows at night. Points are in the cart texture's local coordinates:
// x from the left edge, y down from the top; the cart's foot (the ground between its wheels) is (VENDOR_FOOT.x, VENDOR_FOOT.y).

export type VendorId = 'istanbul' | 'rome' | 'paris' | 'cairo' | 'mumbai' | 'bangkok' | 'tokyo' | 'rio' | 'mexicoCity' | 'newYork';

export interface VendorSpec {
  id: VendorId;
  // The snack in the little bubble over a buyer (painted, no words).
  snack: VendorId;
  // The vendor behind the cart: a chef's toque for the kitchens that wear one.
  staff: 'cashier' | 'chef';
  // Where the vendor stands, relative to the cart's middle (x) and the foot (y: negative is further back).
  vendorDx: number;
  // Rising steam or smoke (hot carts): a point on the cart and the colour of the wisps.
  steam?: { x: number; y: number; color: number; smoke?: boolean };
  // A night glow: a lamp, a lantern or the coals.
  lamp?: { x: number; y: number; w: number; h: number; color: string; strength: number }[];
  // The top (umbrella or canopy) sways a little on its pole: the pivot's y in the texture.
  sway?: number;
}

export const VENDOR_SIZE = { w: 240, h: 290 } as const;
// The ground point the cart stands on, in its texture.
export const VENDOR_FOOT = { x: 120, y: 268 } as const;

export const VENDORS: Record<VendorId, VendorSpec> = {
  istanbul: {
    id: 'istanbul',
    snack: 'istanbul',
    staff: 'cashier',
    vendorDx: 14,
    steam: { x: 150, y: 138, color: 0xffffff },
    lamp: [{ x: 120, y: 160, w: 200, h: 110, color: 'rgba(255,214,140,0.9)', strength: 0.3 }],
  },
  rome: {
    id: 'rome',
    snack: 'rome',
    staff: 'cashier',
    vendorDx: 8,
    lamp: [{ x: 120, y: 190, w: 190, h: 100, color: 'rgba(255,200,230,0.8)', strength: 0.22 }],
    sway: 100,
  },
  paris: {
    id: 'paris',
    snack: 'paris',
    staff: 'chef',
    vendorDx: -6,
    steam: { x: 150, y: 176, color: 0xffffff },
    lamp: [{ x: 120, y: 150, w: 200, h: 110, color: 'rgba(255,214,140,0.9)', strength: 0.3 }],
  },
  cairo: {
    id: 'cairo',
    snack: 'cairo',
    staff: 'cashier',
    vendorDx: 36,
    steam: { x: 92, y: 108, color: 0xffffff },
    lamp: [{ x: 120, y: 170, w: 210, h: 120, color: 'rgba(255,190,100,0.9)', strength: 0.3 }],
  },
  mumbai: {
    id: 'mumbai',
    snack: 'mumbai',
    staff: 'cashier',
    vendorDx: 28,
    steam: { x: 52, y: 126, color: 0xffffff },
    lamp: [{ x: 120, y: 150, w: 210, h: 110, color: 'rgba(255,170,90,0.9)', strength: 0.3 }],
    sway: 100,
  },
  bangkok: {
    id: 'bangkok',
    snack: 'bangkok',
    staff: 'cashier',
    vendorDx: 30,
    steam: { x: 82, y: 164, color: 0xd8d4cf, smoke: true },
    lamp: [
      { x: 84, y: 190, w: 110, h: 70, color: 'rgba(255,110,40,0.95)', strength: 0.5 },
      { x: 120, y: 120, w: 220, h: 120, color: 'rgba(255,200,120,0.8)', strength: 0.2 },
    ],
    sway: 100,
  },
  tokyo: {
    id: 'tokyo',
    snack: 'tokyo',
    staff: 'chef',
    vendorDx: 4,
    steam: { x: 112, y: 172, color: 0xffffff },
    lamp: [
      { x: 34, y: 128, w: 110, h: 130, color: 'rgba(255,60,40,0.95)', strength: 0.6 },
      { x: 130, y: 180, w: 190, h: 90, color: 'rgba(255,190,110,0.8)', strength: 0.18 },
    ],
  },
  rio: {
    id: 'rio',
    snack: 'rio',
    staff: 'cashier',
    vendorDx: 26,
    lamp: [{ x: 120, y: 160, w: 200, h: 110, color: 'rgba(255,230,150,0.9)', strength: 0.24 }],
    sway: 100,
  },
  mexicoCity: {
    id: 'mexicoCity',
    snack: 'mexicoCity',
    staff: 'cashier',
    vendorDx: 30,
    steam: { x: 86, y: 116, color: 0xffffff },
    lamp: [{ x: 120, y: 150, w: 210, h: 110, color: 'rgba(255,190,110,0.9)', strength: 0.28 }],
    sway: 100,
  },
  newYork: {
    id: 'newYork',
    snack: 'newYork',
    staff: 'cashier',
    vendorDx: 26,
    steam: { x: 72, y: 150, color: 0xffffff },
    lamp: [{ x: 120, y: 160, w: 200, h: 110, color: 'rgba(255,224,150,0.9)', strength: 0.26 }],
    sway: 100,
  },
};
