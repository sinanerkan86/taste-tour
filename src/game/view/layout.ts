import type { SectionId } from '../../core/economy';
import { LAYOUT } from '../config';

const WORLD_LEFT = -1500;
const WORLD_RIGHT = 2540;
// The parking lot and its wings span the first block of the street (the building and the plots on either side of it).
// Plots added further out (the urban farm on the right) have their own frontage, see FARM_PLOT.
const LOT_LEFT = -720;
const LOT_RIGHT = 1800;

export interface Point {
  x: number;
  y: number;
}

// Restaurant world coordinates. On a 1080x1920 screen the room fills the band between the HUD
// and the upgrade panel 1:1; taller screens zoom it in (see RoomCamera).
export const ROOM = {
  top: LAYOUT.hudHeight + 8,
  wallBottom: 470,
  bottom: 1010,
} as const;

// The roof terrace on top of the building, stacked above the room like the floors of a doll's
// house: sky and skyline at the top, the back parapet, the deck and the building's front edge.
export const ROOF = {
  top: ROOM.top - 750,
  // Bottom of the skyline: it stands behind the back parapet.
  horizon: -250,
  // The back parapet's coping, and where the deck floor starts.
  parapetTop: -290,
  deckTop: -208,
  deckBottom: 172,
  // The building's front edge (cornice) hides the top of the room's wall.
  edgeBottom: ROOM.top + 14,
} as const;

// In front of the room: the front wall (cut low, like a doll's house, so the room stays visible),
// the pavement where customers queue and passers-by walk, and the street with traffic.
export const FRONT = {
  // The floor runs to the inner side of the front wall.
  floorEnd: 1046,
  // Top of the cut wall, then its outer face down to the pavement.
  capTop: 1040,
  faceTop: 1064,
  faceBottom: 1146,
} as const;
export const STREET = {
  pavementTop: FRONT.faceBottom,
  curb: 1336,
  roadTop: 1356,
  roadBottom: 1640,
  // Lanes are the y of the wheels' contact with the road.
  lanes: [1468, 1592],
  // The strip of the far pavement at the bottom edge of the world.
  bottom: 1730,
} as const;
// People cross the road here (traffic stops for them), between the near and the far pavement.
export const CROSSWALK = { left: 700, right: 840 } as const;

// The parking lot across the street, behind the far pavement. Traffic is one-way through it:
// cars turn in from the far lane at one end, drive along the aisle and leave at the other end
// (which end depends on the side of the road the city drives on). Parked cars face the viewer.
export const LOT = {
  top: STREET.bottom,
  // The ground line of cars driving along the aisle, and of parked cars.
  aisle: 1838,
  slot: 1990,
  // Slots are drawn between these lines; the low wall closes the lot at the bottom.
  slotTop: 1880,
  slotBottom: 2010,
  bottom: 2100,
} as const;
// Gaps in the far pavement where cars turn in and out.
export const DRIVEWAYS = { left: { from: 20, to: 200 }, right: { from: 880, to: 1060 } } as const;
export const LOT_SLOTS: number[] = [130, 296, 462, 628, 794, 960];
// The parking wings (GDD 13) beside the lot, each a stretch of the same aisle with its own driveway and three slots.
// The left one is a shaded lot under trees, the right one an EV charging corner.
export const WING_SLOTS = { left: [-540, -374, -208], right: [1190, 1356, 1522] } as const;
export const WING_DRIVEWAYS = { left: { from: -700, to: -520 }, right: { from: 1620, to: 1780 } } as const;
// Where each wing starts and ends (the lot's own slots are between 0 and 1080).
export const WING_RANGE = { left: { from: LOT_LEFT, to: 0 }, right: { from: 1080, to: LOT_RIGHT } } as const;
// The stretch of the world the parking lot covers (the wings' ground and the asphalt reach EDGE past it).
export const LOT_RANGE = { left: LOT_LEFT, right: LOT_RIGHT } as const;
// Where guests stand while the car is parked for them, and the valet's own spot.
export const VALET_DROP = { left: 330, right: 750 } as const;
export const PARKING_ANCHOR: Point = { x: 540, y: 1880 };
// The bus stop on the restaurant's pavement, left of the door: the shelter, the pole with the sign,
// and where riders step off (the bus stops in the near lane with a door here).
export const BUS_STOP_SPOT = { x: 130, y: STREET.curb - 6, signX: 242, alightY: STREET.curb + 4 } as const;
export const BUS_STOP_ANCHOR: Point = { x: BUS_STOP_SPOT.x - 90, y: BUS_STOP_SPOT.y - 280 };
// Everything the camera may show.
// The world is wider than the building: plots on each side (the cafe and the bakery on the left, the courier hub and
// the urban farm on the right). The building's outer walls (PIER) stand between.
export const WORLD = { top: ROOF.top, bottom: LOT.bottom, left: WORLD_LEFT, right: WORLD_RIGHT } as const;
export const PIER = 48;
// Painted a little past the world's edges (further neighbours and a fade), so nothing ends hard.
export const EDGE = 200;
export const PAINTED = { left: WORLD.left - EDGE, right: WORLD.right + EDGE } as const;

// The courier hub on the right plot: a one-storey garage built like the restaurant (a cut-open room
// with a low front wall). The back wall carries the roll-up door, the charging rack and the dispatch
// board; scooters leave through the opening in the front wall and ride down a ramp onto the road.
export const HUB = {
  // The plot, between the restaurant's right wall and the world's edge, and the hub's inner room
  // (its own outer wall takes PIER on the far side).
  plotLeft: 1080 + PIER,
  plotRight: 1800,
  left: 1080 + PIER,
  right: 1800 - PIER,
  // Back wall: its top edge (under the coping) and the floor line where it meets the floor.
  wallTop: 300,
  wallBottom: 520,
  // Opening in the front wall for the scooters.
  doorX: 1456,
  doorWidth: 320,
} as const;
// The sidewalk cafe on the left plot: a shop house of the bakery's size beside the restaurant (the bakery moved
// one plot further out). The coffee bar's window, the pavement tables in front, the queue at the window and the
// spot where a Barista's special bubble floats.
export const CAFE_HOUSE = { left: -50 - 440, right: -PIER - 2, width: 440 } as const;
export const CAFE_WINDOW_X = CAFE_HOUSE.left + 120;
export const CAFE_ORDER: Point = { x: CAFE_WINDOW_X, y: 1230 };
// Guests queue behind the one being served, toward the door.
export const CAFE_QUEUE: Point[] = [
  { x: CAFE_WINDOW_X + 52, y: 1238 },
  { x: CAFE_WINDOW_X + 100, y: 1248 },
];
// Two bistro tables spill onto the pavement, one at each end of the shop front (the queue keeps the middle).
export const CAFE_TABLES: Point[] = [
  { x: CAFE_HOUSE.left - 4, y: 1234 },
  { x: CAFE_HOUSE.left + 350, y: 1244 },
];
export const CAFE_ANCHOR: Point = { x: CAFE_HOUSE.left + 220, y: 1000 };
// The bakery one plot further out (the cooking school stands one plot beyond it): its door, where
// the baker stands and the apprentice starts, the point beside the cafe's window where trays are handed in, and the
// camera's anchor.
export const BAKERY_HOUSE = { left: CAFE_HOUSE.left - 440, right: CAFE_HOUSE.left, width: 440 } as const;
export const BAKERY_DOOR_X = BAKERY_HOUSE.left + 346;
export const BAKERY_BAKER: Point = { x: BAKERY_DOOR_X, y: 1186 };
export const BAKERY_EXIT: Point = { x: BAKERY_DOOR_X, y: 1232 };
export const CAFE_HANDOVER: Point = { x: CAFE_HOUSE.left + 36, y: 1262 };
export const BAKERY_ANCHOR: Point = { x: BAKERY_HOUSE.left + 320, y: 1000 };
// The urban farm on the plot past the courier hub (the hub's outer wall ends at HUB.plotRight): a glass greenhouse in a
// yard behind a picket fence. The greenhouse's front glass wall stands on `base`; `eave` is where the roof starts and
// `ridge` its top. The gate in the fence, where the farmhand sets out with the cart, and the camera's anchor.
export const FARM_PLOT = { left: 1800, right: WORLD_RIGHT } as const;
export const FARM_HOUSE = { left: 1824, right: 2402, base: 1004, eave: 790, ridge: 500 } as const;
export const FARM_DOOR_X = (FARM_HOUSE.left + FARM_HOUSE.right) / 2;
export const FARM_GATE_X = FARM_DOOR_X + 20;
export const FARM_EXIT: Point = { x: FARM_GATE_X, y: 1262 };
export const FARM_FARMER: Point = { x: FARM_DOOR_X - 60, y: 1060 };
export const FARM_ANCHOR: Point = { x: FARM_DOOR_X, y: 900 };
// The cooking school on the plot past the bakery, at the world's left end: a two-storey house, 560 wide. Its door, the
// ground-floor windows (the teaching kitchen: the instructor's window on the left, the students' on the right), the station
// spots behind the right window, where the graduates gather in front of the door, and the camera's anchor.
export const SCHOOL_HOUSE = { left: BAKERY_HOUSE.left - 560, right: BAKERY_HOUSE.left, width: 560 } as const;
export const SCHOOL_DOOR_X = SCHOOL_HOUSE.left + 280;
export const SCHOOL_WINDOW = { top: 244 + 600, bottom: 244 + 850, left1: SCHOOL_HOUSE.left + 28, right1: SCHOOL_HOUSE.left + 236, left2: SCHOOL_HOUSE.left + 324, right2: SCHOOL_HOUSE.left + 532 } as const;
export const SCHOOL_INSTRUCTOR: Point = { x: SCHOOL_HOUSE.left + 132, y: SCHOOL_WINDOW.bottom - 18 };
export const SCHOOL_STATIONS: Point[] = [0, 1, 2, 3].map((i) => ({ x: SCHOOL_HOUSE.left + 358 + i * 52, y: SCHOOL_WINDOW.bottom - 18 }));
export const SCHOOL_YARD: Point[] = [0, 1, 2, 3].map((i) => ({ x: SCHOOL_DOOR_X - 120 + i * 80, y: 1228 + (i % 2) * 14 }));
export const SCHOOL_ANCHOR: Point = { x: SCHOOL_HOUSE.left + 300, y: 1000 };
// The pass-through in the restaurant's right wall (the shared pier), where couriers walk to the hub.
export const HUB_PASS = { y0: 478, y1: 600 } as const;
export const HUB_PASS_X = 1104;
export const HUB_PASS_Y = 548;
// The parking bays on the hub floor: two rows (back and front) of scooters all facing right, filled column by
// column from the left as the hub grows.
export const HUB_PARKING: Point[] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: 1214 + Math.floor(i / 2) * 150, y: i % 2 === 0 ? 650 : 790 }));

// The dispatch board on the back wall (centre) and the hub's anchor for the camera.
export const HUB_BOARD: Point = { x: 1640, y: 400 };
export const HUB_ANCHOR: Point = { x: 1456, y: 700 };
// Scooters leave the garage here, cross the pavement and join the road at the ramp.
export const HUB_RAMP_X = 1456;
export const HUB_SCOOTER_LANE = STREET.curb + 44;
// Passers-by walk along the pavement here, between the queue and the curb.
export const WALK_LANES = [1272, 1300];
// People and furniture farther back (higher on screen) are drawn smaller, which gives the room
// depth: about 0.72 at the back wall up to 1.12 at the front of the room.
export function depthScale(y: number): number {
  // The terrace deck is a floor of its own with its own range of sizes.
  if (y < ROOM.top) {
    const deck = (y - ROOF.deckTop) / (ROOF.deckBottom - ROOF.deckTop);
    return Math.min(1.06, Math.max(0.74, 0.74 + deck * 0.32));
  }
  const t = (y - ROOM.wallBottom) / (ROOM.bottom - ROOM.wallBottom);
  return Math.min(1.12, Math.max(0.72, 0.72 + t * 0.4));
}

// The pantry shelf against the back wall between the stairs door and the kitchen (its foot), and the
// spot in front of it where the delivery worker puts the crate down. The van stops at the curb.
export const PANTRY_SHELF: Point = { x: 514, y: ROOM.wallBottom + 6 };
export const PANTRY_DROP: Point = { x: 514, y: ROOM.wallBottom + 56 };
export const PANTRY_VAN_X = 470;

export const KITCHEN = { left: 560, right: 1060, counterY: 470 } as const;
export const DISHPIT = { left: 20, right: 250, counterY: 470 } as const;
export const DISHWASHER: Point = { x: 130, y: 430 };
// Chefs stand behind the counter far enough back that head, shoulders and chest show over it.
export const CHEF_Y = KITCHEN.counterY - 40;
// Dirty plates pile up left of the sink, clean ones stack on the right.
export const DIRTY_STACK: Point = { x: DISHPIT.left + 32, y: DISHPIT.counterY - 82 };
export const CLEAN_STACK: Point = { x: DISHPIT.right - 34, y: DISHPIT.counterY - 82 };

// City landmark poster on the wall between the dish pit and the kitchen.
export const POSTER = { x: 405, y: 262, width: 240, height: 110 } as const;

// The stairs to the roof terrace: a doorway in the back wall where the poster hangs while the
// terrace is closed. People climb in the door, reappear at the stair head on the roof, and back.
export const STAIR_DOOR = { x: POSTER.x, top: 262, width: 140, bottom: ROOM.wallBottom } as const;
export const STAIR_FOOT: Point = { x: STAIR_DOOR.x, y: ROOM.wallBottom + 12 };
export const STAIR_HEAD = { x: POSTER.x, base: -174 } as const;
export const STAIR_TOP_OUT: Point = { x: STAIR_HEAD.x, y: STAIR_HEAD.base + 12 };
// Terrace tables are 2-seaters on both sides, staggered so parasols never cover the guests behind.
export const TERRACE_TABLES: Point[] = [
  { x: 140, y: -98 },
  { x: 640, y: -98 },
  { x: 390, y: 38 },
  { x: 880, y: 38 },
];
export const TERRACE_PLANTERS: Point[] = [
  { x: 52, y: 150 },
  { x: 1028, y: 150 },
  { x: 270, y: -182 },
  { x: 640, y: 160 },
];
export const ROOF_BAR_SPOT: Point = { x: 925, y: -162 };
// Where the bartender stands, behind the counter.
export const BARTENDER_SPOT: Point = { x: 925, y: -190 };
export const TERRACE_ANCHOR: Point = { x: 540, y: -20 };

// The entrance is a gap in the front wall. People walk through it from the pavement: outside
// the door, the threshold, and the first step onto the floor.
export const DOOR_X = 300;
export const DOOR_WIDTH = 150;
export const DOOR_OUT: Point = { x: DOOR_X, y: 1182 };
export const DOOR: Point = { x: DOOR_X, y: 1086 };
export const DOOR_IN: Point = { x: DOOR_X, y: 1000 };
// Where people appear and disappear: just past either end of the pavement.
// Customers (walk-ins, and guests leaving) appear and disappear just past the restaurant's own stretch of
// pavement, so they do not walk the whole street; passers-by use STREET_ENDS, the world's far ends.
export const CUSTOMER_ENDS = { left: -150, right: 1230 } as const;
export const STREET_ENDS = { left: WORLD.left - 70, right: WORLD.right + 70 } as const;
export const CASHIER_DESK: Point = { x: 170, y: 640 };
export const CASHIER_STAFF: Point = { x: 170, y: 625 };
// Customers line up to pay from the front of the desk toward the tables.
export const CASHIER_LINE: Point[] = [0, 1, 2, 3, 4, 5].map((i) => ({ x: 170 + i * 52, y: 740 + (i % 2) * 14 }));
export const WAITER_HOME: Point = { x: 470, y: 560 };
// Idle waiters wait spread out along the back of the dining room, not in one clump.
export const WAITER_HOMES: Point[] = [
  { x: 470, y: 560 },
  { x: 640, y: 574 },
  { x: 820, y: 560 },
  { x: 990, y: 574 },
  { x: 340, y: 572 },
];
// Where a VIP guest waits to be noticed, in the open floor inside the door.
export const VIP_SPOT: Point = { x: 190, y: 985 };
// Where a food critic stands taking notes, between the front tables.
export const CRITIC_SPOT: Point = { x: 560, y: 990 };
// Where tour bus tourists gather, in the open floor inside the door.
export const TOURIST_SPOTS: Point[] = [
  { x: 200, y: 1010 },
  { x: 250, y: 950 },
  { x: 390, y: 1010 },
  { x: 410, y: 950 },
  { x: 120, y: 960 },
];

// Delivery: takeaway boxes come out at the right end of the kitchen counter, and couriers walk in
// from the right edge of the room and wait in front of it.
export const DELIVERY_SHELF: Point = { x: 1015, y: KITCHEN.counterY - 8 };
export const DELIVERY_SIGN: Point = { x: 1020, y: KITCHEN.counterY - 175 };
export const COURIER_OUTSIDE: Point = { x: 1180, y: 560 };
// With the hub open there is room for more couriers (and scooters) than the kitchen counter fits.
export const COURIER_SPOTS: Point[] = [
  { x: 1008, y: KITCHEN.counterY + 70 },
  { x: 1044, y: KITCHEN.counterY + 90 },
  { x: 972, y: KITCHEN.counterY + 96 },
  // Only used once the courier hub is open (more scooters).
  { x: 936, y: KITCHEN.counterY + 74 },
  { x: 1030, y: KITCHEN.counterY + 124 },
];
// Couriers without a hub (the first spots only).
export const COURIERS_WITHOUT_HUB = 3;

// Where finished plates wait for a waiter, along the kitchen counter's front edge.
export const PASS_SPOTS: Point[] = [640, 720, 800, 880, 960].map((x) => ({ x, y: KITCHEN.counterY + 4 }));
export const STOVES: Point[] = [660, 820, 980].map((x) => ({ x, y: KITCHEN.counterY - 70 }));

export const TABLES: Point[] = [440, 660, 880].flatMap((x) => [
  { x, y: 650 },
  { x, y: 870 },
]);
export const SEAT_OFFSET_X = 78;

// Where customers line up outside when every seat is taken: from the door along the front wall.
export const QUEUE_SPOTS: Point[] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: DOOR_X + 8 + i * 76, y: 1196 + (i % 2) * 10 }));

// Where each section is pointed at (first tip, spots, drawer focus).
export const SECTION_ANCHORS: Record<SectionId, Point> = {
  entrance: { x: DOOR_X + 110, y: FRONT.capTop - 40 },
  seating: { x: 660, y: 560 },
  kitchen: { x: 820, y: 260 },
  waiters: { x: WAITER_HOME.x, y: WAITER_HOME.y - 150 },
  cashier: { x: CASHIER_DESK.x, y: CASHIER_DESK.y - 150 },
  dishwashing: { x: 135, y: 270 },
};

// Where a tap in the scene opens a part of the restaurant's upgrades (checked in this order).
// Rectangles in world coordinates: x, y, width, height.
export type SpotId = SectionId | 'parking' | 'busStop' | 'terrace' | 'hub' | 'cafe' | 'bakery' | 'farm' | 'school';
export const SPOT_AREAS: [SpotId, [number, number, number, number][]][] = [
  [
    'busStop',
    [
      [0, 1050, 230, 300],
      [0, STREET.roadTop, 560, 130],
    ],
  ],
  ['cashier', [[40, 530, 260, 240]]],
  ['waiters', [[330, 470, 230, 130]]],
  ['kitchen', [[560, 190, 520, 410]]],
  ['dishwashing', [[0, 190, 300, 330]]],
  ['seating', [[330, 600, 750, 400]]],
  [
    'entrance',
    [
      [140, 940, 330, 220],
      [140, 1150, 760, 120],
    ],
  ],
  ['hub', [[HUB.plotLeft, HUB.wallTop - 60, HUB.plotRight - HUB.plotLeft, FRONT.faceBottom + 40 - (HUB.wallTop - 60)]]],
  ['farm', [[FARM_PLOT.left, 300, FARM_PLOT.right - FARM_PLOT.left, FRONT.faceBottom + 40 - 300]]],
  ['cafe', [[CAFE_HOUSE.left, 180, CAFE_HOUSE.width + 20, 1146 + 60 - 180]]],
  ['school', [[SCHOOL_HOUSE.left, 180, SCHOOL_HOUSE.width, 1146 + 60 - 180]]],
  ['bakery', [[BAKERY_HOUSE.left, 180, BAKERY_HOUSE.width, 1146 + 60 - 180]]],
  ['parking', [[WORLD.left, LOT.top, LOT_RANGE.right - WORLD.left, LOT.bottom - LOT.top]]],
  [
    'terrace',
    [
      [0, ROOF.horizon - 130, 1080, ROOM.top - ROOF.horizon + 130],
      [STAIR_DOOR.x - STAIR_DOOR.width / 2, STAIR_DOOR.top - 50, STAIR_DOOR.width, STAIR_DOOR.bottom - STAIR_DOOR.top + 50],
    ],
  ],
];
export const SPOT_ANCHORS: Record<SpotId, Point> = { ...SECTION_ANCHORS, parking: PARKING_ANCHOR, busStop: BUS_STOP_ANCHOR, terrace: TERRACE_ANCHOR, hub: HUB_ANCHOR, cafe: CAFE_ANCHOR, bakery: BAKERY_ANCHOR, farm: FARM_ANCHOR, school: SCHOOL_ANCHOR };

export function spotAt(point: Point): SpotId | null {
  for (const [id, rects] of SPOT_AREAS) {
    if (rects.some(([x, y, w, h]) => point.x >= x && point.x <= x + w && point.y >= y && point.y <= y + h)) return id;
  }
  return null;
}
