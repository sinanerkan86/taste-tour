# Taste Tour: Idle Restaurant — Game Design Document (GDD)

> Status: Draft v0.3 (2026-11-07). Decisions may change through discussion; this document is updated when they do.

## 1. Overview

- **Genre:** Idle / tycoon, restaurant management
- **Platform:** Android (Google Play), iOS possible later
- **Target market:** Global (priority: US/Europe); languages: English, Turkish, French and Simplified Chinese (the device language by default, changeable in the settings)
- **Monetization:** Rewarded ads (main revenue) + in-app purchases ("Remove ads", permanent 2x). **No** forced (interstitial) ads at launch.
- **One-liner:** Grow a single restaurant from a street stall into a huge venue, unlock dishes from world cuisines, balance the sections, and open franchises in cities around the world.

## 2. Core loop

Customer arrives → sits → orders → chef cooks → waiter serves → customer pays → plate goes to the dish pit
→ money is spent on upgrading sections / hiring staff / unlocking new dishes
→ restaurant grows → prestige (franchise) restarts in a new city with a permanent multiplier.

Early on the player can speed things up by tapping; as staff are hired, everything becomes automated.
A tap on the restaurant earns a fifth of a second of income (Rush and review included), but at least 25% of one customer's bill. The minimum only matters in the first minutes, where it makes a tap worth about a second of income. (Changed 2026-11-11, version 1.8.1: before, a tap was always 25% of a bill, so its worth had no visible link to the income per second and it faded to nothing in later cities, while daily tasks still asked for taps.) Five taps a second double the income while the player taps; the balance simulation ignores tapping. Tour bus taps (section 6e) pay a whole second of income times the combo.

**Upgrading in the scene (2026-11-12, the user's idea).** Upgrades are bought where they happen: a tap on a part of the restaurant (the door and the line outside, the tables, the waiters' station, the kitchen, the cashier's desk, the dish pit, the parking lot) opens its rows in the upgrade drawer, with a glowing golden outline around that part, and the camera scrolls it into view above the drawer. The kitchen also shows the delivery row, the cashier the Night Safe, the lot the valet service. A green arrow bobs over each part that has an upgrade the player can pay for right now. The drawer at the bottom is closed by default and shows only its tab strip (Restaurant, Menu, Lab, Expand and the buy amount), so the scene gets nearly the whole screen; a tab opens its whole list as before (tap it again, the grip on top, a tap on empty ground or the back button closes it). Tapping the bottleneck "!" opens that section. A tap still tips as well. Code: `UpgradePanel` (modes closed / tab / spot), `SPOT_AREAS` in `layout.ts`, `SpotMarkers.ts`.

The panel has an x1 / x10 / Max toggle: one tap buys that many levels (Max: as many as the money covers). The choice is remembered (player settings are stored apart from the save). The economy is the same; it only cuts the number of taps (the simulation buys about one level every 5 seconds in the first city).

## 3. Restaurant sections

| Section | What it controls | Upgrades |
|---|---|---|
| Entrance / sign | Customers per minute | Billboard, decor, rating (stars) |
| Dining room | Seating capacity | Table count, floors, terrace |
| Kitchen | Cooking speed/capacity | Chef count, chef speed, stove count |
| Waiters | Serving speed | Waiter count, waiter speed |
| Cashier | Payment speed | Cashier, contactless payment |
| Dishwashing | Clean plate supply; service stops if it falls short | Dishwasher staff, dishwashing machine |
| Delivery | Second income line: couriers sell what the kitchen has time for (section 3b) | Courier level (opened with a one-time purchase) |

All six dine-in sections are there from the start; delivery opens later with a one-time purchase.

### Soft bottleneck and section specialties (the heart of the game)

Changed 2026-11-20 after playtest feedback: the old hard `min()` told the player exactly where to upgrade, like solving a formula. Now customers per second is a **soft minimum** of the six section rates (entrance, seating, kitchen, waiters, cashier, dishwashing; parking and terrace already added):

`flow = ( Σ rate_i^-p / 6 )^(-1/p)`, with `p = FLOW.softness = 3`.

Equal rates give that rate; the weakest section still pulls the flow down the most, but every section upgrade raises income a little, so the player can choose where to invest. `throughput()` returns the flow and the **busiest** section (highest load `flow / rate`, in practice the weakest). `sectionLoad()` gives each section's load: above 1 it is under pressure, below 1 it has spare capacity.

Delivery (section 3b) and the bus stop (13) sit outside this chain: they use only what the kitchen / dining room have left over (`rate - flow`, never below 0).

**Specialties.** A section with capacity beyond the flow is not wasted: its surplus `s = rate / flow` (only above 1) earns a bonus `weight × log2(s)`, capped (`SPECIALTIES` in config):

| Section | Specialty | Effect | Weight / cap |
|---|---|---|---|
| Kitchen | Quality | bill up (dine-in and delivery) | 0.19 / 0.60 |
| Dining room | Comfort | guests order more, bill up | 0.15 / 0.50 |
| Waiters | Service | tips, income up | 0.11 / 0.35 |
| Entrance | Buzz | income up; VIP guests and events come sooner (gap / (1 + bonus)) | 0.06 / 0.20 |
| Cashier | Express | income up | 0.06 / 0.20 |
| Dishwashing | Spotless | income up; a critic's good review lasts longer (x(1 + bonus)) | 0.06 / 0.20 |

The bonuses multiply dine-in income (`incomeBreakdown`, so offline earnings, taps and events follow). The weakest sections have no surplus and no specialty, so the flow and the bonuses pull the player in two directions: fix the weak link, or push a favourite section ahead for its bonus. Two styles are both viable (checked in the sim, see section 7): even growth ("volume") and fine dining (kitchen, dining room and waiters ahead).

- The panel shows it: every section row has a slim load gauge (green below 0.75, amber 0.75 to 1, red above 1), a specialty line ("Quality +14% (max +60%)") and a soft "BUSIEST" tag on the highest-load row (picked when the drawer opens or switches view and kept until the next change, so it and the staff help button do not hop between rows while the player buys). No red marker in the scene.
- The scene shows it physically: each section's real rate is scaled by the same factor so the flow runs at the visible customer rate (at most 1.2 customers/s on screen); sections under pressure fall a little behind, so work piles up in front of them in proportion to their load:

| Under pressure | What the player sees |
|---|---|
| Entrance | A calm, half-empty room; staff idle |
| Dining room | Few open tables (closed ones are dimmed), a line at the door, customers turned away |
| Kitchen | Every seat taken, order bubbles turn red and shake |
| Waiters | Finished plates pile up on the pass |
| Cashier | A long line at the register; diners stay seated waiting for it |
| Dishwashing | A growing dirty plate pile, no clean plates, chefs stand idle |

Status bubbles explain stalls: "zzz" over staff idle for 4+ s, "no plates" or "pass full" over chefs who have orders but cannot cook, a coin over diners waiting for room in the cashier line, and a sweat drop over the working staff of the busiest section. A one-time tip in the first session explains it (the busiest section slows everyone most, every upgrade helps, spare capacity earns a specialty) and then opens that section's rows with the gauges.

Staff on screen: chefs and waiters grow by one every 25 section levels (waiters also when they would otherwise have to run), plus one cashier and one dishwasher.

## 3b. Delivery

Added 2026-11-12 (version 1.9.0). A second income line next to the dining room, and a reason to grow the kitchen past the dine-in bottleneck.

- **Opening:** the "Delivery" row in the Restaurant tab (between the dish pit and the Night Safe) costs 1e7 in the city's cost scale. The greedy simulation opens it after the third dish, about 13 minutes into the first city and 8-9 minutes into later ones. It starts over closed with every franchise, like the Night Safe (`deliveryLevel` in the save, 0 = closed).
- **Couriers:** after opening, the row levels up couriers like a section: `courier rate = 0.3 × level × 1.5^milestones` orders per second, cost `2e3 × 1.23^(level-1)` (the Restaurant Manager discount applies, Head Start does not).
- **Shared kitchen:** couriers skip the dining room, the waiters, the cashier and the dish pit (takeaway boxes, paid in the app), but the kitchen cooks for both, dine-in customers first. `delivery orders/s = min(courier rate, kitchen rate - dine-in customers/s)`. While the kitchen is the dine-in bottleneck there is nothing to spare and delivery earns nothing.
- **Pay:** a delivery order pays half a dine-in bill (smaller orders, the platform's cut). `income = (dine-in customers/s + 0.5 × delivery orders/s) × bill × bonuses`; offline earnings, Rush, the critic's review and every "seconds of income" reward include it.
- **Panel:** the row shows the orders per second going out. When the kitchen holds delivery back, an orange "KITCHEN FULL" tag appears and the detail reads "x of y orders/s: upgrade the kitchen", because more couriers would not help.
- **Scene:** a delivery badge hangs over the right end of the kitchen counter. Couriers (teal jacket, white helmet, yellow insulated box on the back; one more every 25 levels, up to 3) walk in from the right edge, wait in front of the counter, take a kraft box when a chef cooks one, show the payment and ride off. Chefs cook for tables first and for couriers only with spare time (the scene follows the economy's delivery rate), so with a busy kitchen the couriers wait under a steaming-pot bubble.
- **Balance (sim):** delivery ends each city at about 14% of income; the kitchen holds it back about three quarters of the time, so kitchen upgrades become a real choice even when the kitchen is not the bottleneck, and couriers are about 6% of purchases. Cities got a little faster (Istanbul 57 → 52 min, later cities 35-39 min), which stays inside the 35-40 minute target, so no cost was retuned.

## 4. Menu (world cuisine)

- **Taste tour:** every customer orders one serving of *each* dish on the menu, so the bill per customer is the sum of all dish prices. A new dish always raises income, which keeps the model easy to understand.
- Dishes unlock strictly in order; each dish is leveled separately (price ×level, ×2 at milestones).
- A dish is **mastered** at level 100 and stops leveling. Growth then has to come from the next dish, which prevents one cheap dish from making newer dishes pointless.
- Cooking time is visual only (animation length); it does not affect the economy. The kitchen's capacity is set by its own upgrades.

- The Menu tab shows every dish of the city from the start with its icon and unlock price; dishes after the next one are faded with a padlock and "unlocks after <previous dish>".

Unlock order for Istanbul: Döner → Lahmacun → Pide → Köfte → Mantı → İskender → Baklava.

Diners show what they ordered: the order bubble over a seated customer carries that dish's icon.
Each next dish is worth ~8× the previous one.

## 5. Restaurant growth (visual stages)

Within each city the restaurant gets cozier with every dish on the menu, so each unlock is also something to see. A new piece pops in with a sparkle:

| Dishes on the menu | New decor |
|---|---|
| 2 | Warm string lights along the top of the wall |
| 3 | Potted plants by the walls |
| 4 | A patterned rug in the city's accent color under the dining room |
| 5 | A chalkboard menu on the wall |
| 6 | Candles flickering on every table |
| 7 | A red carpet and brass posts with velvet ropes at the entrance |

A franchise starts the new city plain again, so the growth is felt in every city.

### Section looks

Each section also gets a new look at levels 25, 50 and 100 (`STYLE_LEVELS`; the first city ends with sections around level 100-150, so a normal run sees all three). A short note announces it and the room scrolls there if it is off screen.

| Section | Lv 25 | Lv 50 | Lv 100 |
|---|---|---|---|
| Waiters (start: polo shirt and waist apron) | White shirt and vest | Bow tie | Black tailcoat |
| Cashier (start: polo shirt and waist apron) | Same steps as the waiters, plus a tip jar | Card terminal | Flowers on the desk |
| Kitchen (start: cooks in plain shirts and aprons, no hats) | Chef jackets and toques, stockpot and cutting board | Red neckerchiefs, copper pans under the hood | Tall toques, heat lamps on the pass, service bell |
| Dining room | Gold-trimmed table cloths with napkins and wine glasses | Velvet chair cushions in the city color | Brass table lamps with warm light |
| Entrance | Chalkboard A-frame sign | Clipped topiary trees by the door | Lantern over the door |
| Dish pit (start: grey shirt) | Light blue shirt, soap and sponge | Blue neckerchief, plate rack on the wall | White jacket, steel splashback |
### Roof terrace

A second floor on top of the dining room (built 2026-11-20), bought in the Expand tab (fourth row, then the roof bar) or by tapping the roof or the stairwell door in the scene.

- *Economy* (`TERRACE` and `ROOF_BAR` in config, `terraceLevel` and `roofBar` in the state, both start over with a franchise): opening costs 4e7 in the city's cost scale, then levels cost like a section level (base 3e4, x1.27). The terrace adds seated customers per second to the seating rate (base 0.2/s), so it is not a seventh section and the slowest-link rule is unchanged. Terrace guests order 20% more: the dining room's bill multiplier grows by the terrace share of seated customers x 0.2 (`seatingSplit`). The roof bar (2.5e12 in the city's scale, needs terrace level 25) raises the terrace rate by 25% and the bonus to 30%. In the sim the terrace opens about 24 min into Istanbul and 12 min into later cities, the bar about 10 and 6 minutes later, and the bill bonus at the end of a city is 7-8%.
- *Panel*: the row shows the terrace's guests per second and the bill bonus; the bar row is locked until level 25.
- *Scene* (`Terrace.ts`, art in `terraceArt.ts`, `ROOF` and the stair constants in `layout.ts`): the world grows 650 px upward, so the terrace is a drag up from the opening view. Always visible: sky, the city's landmark on the skyline, the roof, a water tank, air conditioners and the stair head. Closed: a tarp banner with a padlock and a builder's fence. Open: wooden deck, glass railing, string lights, planters and four tables with parasols in the city's accent color; the stairwell doorway covers the wall poster. People climb the stairs (fade out at the door, in at the stair head), waiters carry plates up and come back, and finished guests come down to the cashier. Dev: `/?terrace=30&bar=1`.

### Goal bar

A small card under the HUD always names the next goal with a progress bar: the next dish (money / unlock cost), then the first Chef Star (run reputation / star threshold), then "ready to open in <next city>". Tapping it goes where the goal is done: the dish row in the Menu tab, the bottleneck section, or the franchise dialog.

## 5b. The restaurant's name (added 2026-12-01)

On the first launch of a new game (and once for older saves) a dialog asks the player to name the restaurant before anything else: a live preview of the facade board, a text field (18 characters), a dice for a warm suggestion in the player's language and an "Open the doors!" button. The name goes on the board above the door and on the courier hub's signs; the view scrolls to the board, which lights up with a banner. It stays through franchises (each city is another branch) and can be changed in Settings. "Taste Tour" remains the game's name.

## 6. Prestige: Franchise

- Sell the restaurant and start from scratch in a new city; earn permanent **Chef Stars** as a multiplier (+10% income each).
- **When:** the franchise opens once the city's whole menu is unlocked (a clear goal per city). Staying longer still earns more stars, but less and less.
- **Stars** come from the current run only: `stars = floor((run reputation / 1.5e11)^(1/3))`, where reputation is the run's earnings measured in the city's cost scale. An on-pace city gives about 10 stars.
- 10 cities along a route around the world: Istanbul → Rome → Paris → Cairo → Mumbai → Bangkok → Tokyo → Rio de Janeiro → Mexico City → New York (the big finale), then the list starts over with bigger numbers ("Istanbul II").
- Each city serves only its own cuisine: 7 well-known dishes (nothing too obscure), ordered like a meal from street food to main courses and ending with a signature dessert. No dish appears in two cities (70 dishes in total).

| City | Menu |
|---|---|
| Istanbul | Döner, Lahmacun, Pide, Köfte, Mantı, İskender, Baklava |
| Rome | Bruschetta, Pizza, Carbonara, Lasagna, Risotto, Ossobuco, Tiramisu |
| Paris | Croissant, Crêpe, Croque Monsieur, Quiche, Ratatouille, Coq au Vin, Crème Brûlée |
| Cairo | Falafel, Ful Medames, Koshari, Shawarma, Mahshi, Fattah, Om Ali |
| Mumbai | Samosa, Pav Bhaji, Masala Dosa, Butter Chicken, Tandoori Chicken, Biryani, Gulab Jamun |
| Bangkok | Spring Rolls, Satay, Som Tam, Pad Thai, Tom Yum, Green Curry, Mango Sticky Rice |
| Tokyo | Gyoza, Ramen, Tempura, Tonkatsu, Sukiyaki, Sushi, Mochi |
| Rio de Janeiro | Pão de Queijo, Coxinha, Açaí Bowl, Moqueca, Feijoada, Churrasco, Brigadeiro |
| Mexico City | Tacos, Quesadilla, Guacamole, Tamales, Enchiladas, Mole, Churros |
| New York | Hot Dog, Bagel, Burger, Buffalo Wings, Pastrami Sandwich, Steak, Cheesecake |

- Each city also has its own color palette (wall, tiles, floor, table cloths) and a framed poster of its landmark on the wall: mosque (Istanbul), Colosseum (Rome), Eiffel Tower over rooftops (Paris), pyramids and a palm (Cairo), the arched gateway by the sea (Mumbai), temple spires (Bangkok), torii gate and mountain (Tokyo), Sugarloaf with its cable car (Rio), stepped pyramid (Mexico City), skyline (New York).
- Each city also has its own music (added 2026-11-12), all original tunes synthesized in code: saz and darbuka in the Hicaz mode (Istanbul), mandolin tremolo and guitar (Rome), a musette accordion waltz (Paris), ney, oud and riq (Cairo), sitar over a tanpura drone with tabla (Mumbai), ranat, gong circle and ching (Bangkok), koto with taiko (Tokyo), bossa nova guitar and flute (Rio), mariachi trumpets and vihuela in 6/8 (Mexico City) and the jazz café (New York). A franchise cross-fades to the new city's tune; the melody joins on the second time round so a city opens softly.
- New cities = ready-made content for future updates.
- **World tour map:** tapping the city pill in the HUD opens a scrolling map where a road winds up through a meadow (trees, ponds, drifting clouds) from the first city to the next ones. Each city is a round window with its landmark: finished cities show the stars they gave (stored per city in the save as `cityStars`), the current one glows under a bouncing pin with its menu progress, and the cities ahead wait under a padlock with their first dish floating beside them. Golden footsteps mark the road travelled. After the sixth city the list repeats with "II", "III".
- **Franchise perks** (added 2026-11-07, because cities felt like reskins of each other): after confirming a franchise the player picks one of three perks (the first franchise always offers Manager, Head Start and Famous Chain; later offers are a stable shuffle per city, so reloading does not reroll them). Perks are permanent:

| Perk | Max level | Effect |
|---|---|---|
| Restaurant Manager | 1 | Restaurant section upgrades cost 30% less. (It used to buy levels by itself; playtesting showed that took away the choice between upgrading and saving for a dish, so nothing may spend the player's money automatically.) |
| Head Start | 3 | New restaurants open with every section at level 10 / 25 / 50 |
| Famous Chain | no cap | Income +50% per level |
| Brand Value | 5 | Franchises award +20% stars per level |
| Research Grant | 3 | Kitchen Lab projects run 25% faster per level |
| Second Lab | 1 | Two lab projects at once |

  Tapping the Chef Stars counter lists the star bonus and the perks owned.
- **In the game:** the HUD shows the city and the Chef Stars. When the menu is complete a "Franchise" button appears in the HUD with the stars on offer (it keeps counting up while the player stays). Its dialog shows the stars to gain, the income bonus before → after, and that money, sections and dishes start over. Confirming fades to the new city, which greets the player with a banner.

## 6b. Kitchen Lab

Added 2026-11-07 after playtesting: the game had no reason to come back and little to decide. The Lab is the panel's third tab. The player starts a research project; it runs on real time, also while the game is closed, and when it is done it waits for the player to tap "Collect" (a return hook: the welcome-back dialog names the projects that finished while away). Research is free; the cost is time. One project at a time (two with the Second Lab perk). A red "!" on the Lab tab shows when a project is done or the lab is idle; a one-time tip points at the tab once the second dish is on the menu. Lab levels survive franchises.

| Project | Levels | Per level | Durations |
|---|---|---|---|
| Secret Spices | 10 | Income +25% | 3m, 15m, 45m, 1.5h, 3h, 5h, 8h, 12h, 16h, 24h |
| Local Suppliers | 10 | Upgrade and unlock costs ×0.94 | 5m, 20m, 1h, 2h, 4h, 6h, 9h, 12h, 18h, 24h |
| Night Shift | 6 | Offline earnings counted for 1 more hour (2h → 8h) | 10m, 45m, 2h, 4h, 8h, 12h |
| Tour Guide | 5 | VIP tips +30%, VIPs come 12% sooner | 15m, 1h, 3h, 6h, 12h |
| Event Planner | 4 | Rush +1h per ad, Rush cap +3h | 30m, 2h, 6h, 12h |

The short first levels teach the Lab in the first session; the long ones fill a night or a work day. Numbers live in `RESEARCH` / `LAB` in the economy config. A rewarded ad halves the time left on a running project (`labSpeedUp`, added 2026-11-11): once per project level and only while more than 5 minutes are left, so the short teaching levels never ask for one. A running project that can still be sped up shows a blue button with the ad icon and the time left; tapping it opens the offer.

## 6c. Reminders (local notifications)

Added 2026-11-07 as the first retention feature. When the game goes to the background it schedules phone reminders; when it comes back they are cancelled (and shown ones cleared). No server: the phone schedules them itself.

- **Research done:** the first running project that finishes ("Night Shift is ready in your Kitchen Lab").
- **Till full:** offline earnings reach their cap (2h, more with Night Shift).
- **Rush over:** Rush time runs out.
- **Pantry empty** (added 2026-12-01, 6j): the fresh-ingredient stock runs out while the player is away; not sent with auto-order.

- **Daily reward waiting:** at 11:00 local, today if today's reward is still waiting and it is before 11:00, else the next day. It comes on top of the limit below, but not within an hour of another reminder.

Rules against nagging: nothing due in the first 5 minutes; reminders due in quiet hours (22:00-09:00 local) wait until 09:00; reminders less than an hour apart are merged (the earlier wins); at most 2 per absence. Delivery is inexact (no exact-alarm permission), so a reminder can come some minutes late. The permission (Android 13+) is asked once, when the player starts their first research project; Settings has a "Reminders" switch. Logic in `src/core/notifications.ts` (`NOTIFY`), system side in `src/game/notifications.ts`.

- **We miss you** (added 2026-11-11): once per absence, two days after leaving at 18:00 local, "Your restaurant misses you!" (signed by the city's chef once they are recruited: "Chef Selim misses you!"). It comes on top of the limit above, unless another reminder is due within the hour; opening the game cancels it, so active players never see it.

## 6d. Daily rewards and daily tasks

Added 2026-11-07 (retention, second step after reminders). A gift button in the bottom left corner of the room (red "!" when something can be collected) opens the Daily Rewards dialog. It also opens on its own once a day for a returning player when a new reward is ready (after the welcome-back dialog; never before the first bottleneck tip is seen). Days are local calendar days.

- **Daily reward streak:** a 7-day cycle; missing a day starts over at day 1, day 8 starts the cycle again. Money rewards are seconds of current income (without Rush), so they are worth the same at every stage and in every city.

| Day | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Reward | 10 min income | 20 min | Rush 1h | 30 min | 45 min | Rush 2h | 1h income + Rush 2h |

- **Daily tasks:** three a day (easy, medium, hard), picked from the date with a seeded random, so they stay the same all day. Rewards 10 / 15 / 20 min of income; finishing all three opens a chest (30 min of income + Rush 1h). Rush rewards respect the usual Rush cap.

| Task | Easy | Medium | Hard |
|---|---|---|---|
| Upgrade sections (levels bought by the player) | 10 | 25 | 50 |
| Level up dishes | 10 | 25 | 50 |
| Tap the restaurant | 30 | 60 | 100 |
| Run the restaurant (game open) | 5 min | 10 min | 20 min |
| Start a research project (left out once the lab is finished) | 1 | 1 | 1 |
| Serve VIP guests (watch the VIP ad) | 1 | 1 | 2 |
| Serve guests during the lunch or dinner rush (dine-in guests who pay at the cashier on screen; added 1.20.0) | 15 | 30 | 60 |

The daily state lives in the economy (`daily`) and moves along with a franchise. Code: `src/core/economy/daily.ts` (`DAILY`), `src/game/ui/DailyModal.ts`.

Next to "Collect", a "Collect 2x" button doubles the day's reward (money and Rush) for a rewarded ad (placement `dailyDouble`).

**Weekly tasks and streak saver** (added 2026-11-11, version 1.7.0). The dialog has two tabs, Daily and Weekly (a red "!" on a tab with something to collect).

- **Weekly tasks:** three a week (weeks start on Monday at local midnight), picked from the week number with a seeded random. Each pays 1h of income and 1 chef card; finishing all three opens a big chest (3h of income, Rush 4h, 3 chef cards). Progress counts with the daily tasks (one upgrade counts for both). About 15-20 minutes of play a day finishes them.

| Weekly task | Target |
|---|---|
| Upgrade sections | 150 |
| Level up dishes | 150 |
| Tap the restaurant | 300 |
| Run the restaurant | 90 min |
| Start research projects (left out once the lab is finished) | 4 |
| Serve VIP guests | 6 |
| Serve guests during a rush | 250 |
| Open daily chests (weekly only) | 4 |

- **Streak saver:** when exactly one day was missed and the streak was at least 2 days, the streak line turns into "You missed a day! Watch an ad to keep your N-day streak." with a Save button (placement `streakSave`). The missed day counts as collected, without its reward. Once per week. Code: `WEEKLY`, `streakSaveable`, `saveStreak` in `daily.ts`.

## 6e. Scene events

Added 2026-11-07 (retention, third step) so a session has surprises and short goals. While the game is open, one event starts 2.5 minutes in and then every 4-6 minutes (never the same kind twice in a row; paused before the first bottleneck tip and while the daily dialog or the world map is open). A card under the goal bar shows the event's title, detail, progress bar and time left. Events are not saved: closing the game ends them. Numbers live in `EVENTS` in the economy config, logic in `src/core/economy/events.ts`.

- **Food critic (60 s):** a critic in a beret with a notepad stands among the tables. The goal is a customer rate a bit above the current one: what spending half the current money plus 30 s of income on the bottleneck would reach, clamped to 1.05x-1.3x of now (no critic when even 1.05x is out of reach). Reaching it in time gives a 5-star review: income x1.5 for 15 minutes (stacks with Rush, runs offline like Rush, does not carry through a franchise). Missing it: the critic shrugs and leaves.
- **Tour bus (25 s):** five tourists with cameras gather by the door. Every tap pays a tip of 1 s of income times the combo; six quick taps raise the combo by one (up to x5), a pause over 1.2 s resets it. If the tips reach at least 20 s of income, the player may watch an ad to get them again (2x, placement `busDouble`).
- **Street musician (45 s, added 2026-12-01):** a busker of the city (a baglama in Istanbul, mandolin, accordion, oud, bansuri, khaen, shamisen, cavaquinho, trumpet, saxophone) walks in along the pavement and sets up near the curb; the 45 s clock starts when they are in place. Notes rise from the instrument about every 0.8 s and float up for 3.5 s; tapping a note catches it and tips 3 s of income times the streak multiplier (`noteTip`: 1 + one step per 5 notes caught in a row, up to x3; a note that floats away resets the streak). Each caught note plays the next note of a short tune on the city's instrument and brings a listener (up to 5); the city music is ducked to 60% for the set. After the set the tips can be doubled with an ad (`musicianDouble`). Always eligible, never twice in a row. Details in section 13, step 3b.
- **Rain shower (60 s, added 2026-12-01):** the sky greys, slanted rain falls over the street, the lot, the side plots and the roof terrace (not into the dining room and kitchen under the roof), splashes, puddles and a wet sheen appear, most passers-by open umbrellas and everyone walks faster. While it rains guests shelter inside: the entrance's arrivals are multiplied by 1.6 (`EVENTS.rain.entranceFactor`, `rainArrivalFactor`), exactly like a rush, live only (offline earnings ignore it). Every 1.8-3 s a soaked passer-by without an umbrella (a water drop over the head) hurries by; tapping one opens an umbrella over them, tips 6 s of income (`shelterTip`) and they join the door queue as a customer (or walk on). No ad. The 60 s count excludes the 4 s fades; afterwards the road dries slowly and a rainbow fades in over the skyline for about 20 s. Always eligible, never twice in a row. Details in section 13, step 3c.
- **Food festival (3 min):** a random unlocked dish of the city sells at 3x its price; the extra income shows in the HUD.

## 6g. The restaurant's day (lunch and dinner rush)

Added 2026-11-20. While the game is open the restaurant lives through a short day of 600 s: morning (0-20%), **lunch rush** (20-38%), afternoon (38-64%), **dinner rush** (64-85%), closed (85-100%, see 6h). Numbers in `DAY` in config, logic in `src/core/economy/day.ts`, `dayTime` is saved (it survives sessions and franchises, does not advance offline).

- **Economy:** a rush multiplies the entrance's arrivals (walk-ins and drivers) by 2.5 (closed: none, section 6h), with 2% of the day of ramp between phases (`sectionRates(state, entranceFactor)` and everything built on it take the factor). With the soft bottleneck this raises the flow a little, lowers the entrance's relative load and raises its specialty, so a rush pays about +10-15% while it lasts. Since 6h the closed hours cost the dine-in income of 15% of the time, so the day's average is about -8% to -10% in balanced restaurants (see 6h for how the costs make up for it). The scene earns the difference live (`dayBonusPerSecond`); offline earnings and `baseIncomePerSecond` do not see the day. The sim adds the day's average (`dayAverageBonusPerSecond`); with 6h costs come down globally to keep the city times (see 6h).
- **Scene:** the light follows the day (`DayLight.ts`): multiply layers tint the roof, room and street, the sky gets a sunset glow over the dinner rush and at night a navy layer with stars, the room's window follows, and the street lamps, the name board's lamps, the open door, the terrace's string lights and the nearby buildings' windows glow after dusk. In a rush customers arrive faster on screen (half of the extra arrivals, so queues and waits show the busiest section), the street gets busier, and a calm banner announces it. A chip left of the goal card shows the phase and the time to the next rush; tapping it shows a wordless day strip (`DayStrip.ts`: the phases in proportion with sun/sunset/moon icons, boundary times, a people icon with x2.5 on both rushes and a "now" marker).
- **Dev:** `/?day=morning|lunch|afternoon|dinner|closed`, `/?daylen=60`.

## 6h. Opening hours and night cleaning (added 2026-11-20)

From playtest feedback: the restaurant should have opening hours (09:00-22:00); when it is closed the staff cleans, cleaning speed can be improved, and if cleaning is not done by morning the restaurant opens late. A rewarded ad can do the cleaning. Builds on the day of section 6g.

- **Clock.** The 600 s day gets a virtual clock shown in the day chip (e.g. "13:40"). The open hours 09:00-22:00 take 85% of the day (510 s); the closed hours 22:00-09:00 run faster and take 15% (90 s), so a player with the game open rarely waits on a closed restaurant. Phases (share of the day): morning 09:00-12:00 (0.20), lunch rush 12:00-14:30 (0.18), afternoon 14:30-18:30 (0.26), dinner rush 18:30-22:00 (0.21), closed 22:00-09:00 (0.15). The old "night" phase becomes "closed".
- **Closing.** At 22:00 the door sign turns to "Closed" and no new guests come in (entrance arrivals 0, VIPs, buses and events wait for the morning). Guests already inside finish their meal and pay; nobody is sent away.
- **Delivery works at night.** Couriers keep going while the dining room is closed: the whole kitchen capacity goes to delivery orders (normally only the spare after the tables). This softens the closed hours and makes delivery worth more.
- **Cleaning.** Once the last guest leaves, the staff cleans (the visible work is described under "Dirt and housekeeping" below, paced to the core's progress). Cleaning needs `CLEAN.baseSeconds` (about 120 s) of work, made faster by the dish pit's spare capacity: speed = 1 + Spotless bonus / cap × `CLEAN.maxSpeedup` (about 1.5), so a dish pit with plenty of spare capacity cleans in about 48 s and one that is the busiest section takes the full 120 s. Upgrading the dish pit is the "cleaning speed" upgrade; its panel row shows the cleaning time.
- **Dirt and housekeeping** (visual only, no economy or save change; `src/game/view/Dirt.ts`, art and spot list in `dirtArt.ts`). The restaurant gets dirty slowly and evenly while it is open: about 50 small painted spots (floor stains, footprints, spills, napkins and crumbs on the dining floor; cups, napkins and crumbs on the tables; grease and scraps on the kitchen counter; puddles and scraps at the dish pit; receipts and coins at the cashier desk; the same on the terrace deck and tables while the terrace is open). Each spot has a seeded appear threshold over the open hours (`openProgress(fraction)` in `day.ts`: 0 at 09:00, 1 at 22:00) and fades in softly; spots of closed tables or a closed terrace do not exist. At closing everything is dirty. When the room is empty each role cleans the spots of its own area, nearest first: waiters mop floor spots (mop in their hands, a wet-floor cone beside them, a wet sheen that fades) and wipe table spots with a cloth (alternating, using the stairs for the terrace), chefs scrub the kitchen counter (only between orders, never pulled away from cooking for tables or couriers), the dishwasher mops and wipes the dish pit, the cashier tidies the desk. A spot fades out with a sparkle when done. The crew is paced to `cleanProgress` and `cleanSeconds`: a role may start new spots only a little ahead of the progress, and if the progress gets ahead (a fast dish pit, nobody of the role on screen) the remaining spots fade with it; at 100% (or the night crew ad, or the doors opening) the rest fades out at once and everyone drops their tool and goes home (no idle zzz while cleaning). Loading mid-day or mid-night shows the right dirt without animations. Dev: `/?day=closed` starts dirty and gets cleaned, `/?daylen=60` speeds the day up.
- **Late opening.** At 09:00 the restaurant opens only if cleaning is done; otherwise the clock keeps running, the chip says "Opening late: cleaning 70%" and the doors open as soon as it is done (the morning gets shorter). A clean restaurant opens exactly at 09:00.
- **Night crew ad.** While closed, the chip offers "Open now" for a rewarded ad: the night crew finishes cleaning and the doors open at once (skips the rest of the closed hours). Once per day.
- **Economy.** The closed hours lose dine-in income for 15% of the playing time; delivery at night and the longer rushes make up for it. `DAY.rushArrivals` stays 2.5: the rush effect saturates in the soft bottleneck, so no rush value makes up for 15% of closed time (4 or even 8 only shaved about 1% off the city times). Instead one global discount, `CITY.closedHoursCostFactor` = 0.905, multiplies every city's cost scale (`cityCostScale`; per-item numbers are untouched). With it the sim's city times are Istanbul 1h 5m -> 1h 7m, Rome 25m 41s -> 26m 40s, Paris 28m 37s -> 29m 44s, Cairo 30m 4s -> 30m 36s, Mumbai 29m 27s -> 30m 36s (all within +4%), stars gained and the lab/perk picks are unchanged, and delivery ends at 4-10% of income. The bot's franchise timing has a cliff around a factor of 0.90 (Istanbul jumps to 1h 16m below it), so retune carefully.
- **Offline.** Unchanged: offline earnings do not see the day and the day does not advance offline, so nobody comes back to a dirty, closed restaurant.
- **Save.** `cleanProgress` (0-1, 1 = clean; closing resets it to 0), `dayIndex` (closing times passed) and `nightCrewUsed` (the `dayIndex` it was last used on, -1 = never) in the state, repaired in `parseSave`; old saves start clean. Open = not in the closed phase and `cleanProgress` is 1 (`isOpen`).
- **Quieter nights** (added 1.20.0). While the restaurant is closed (closed hours, cleaning, opening late) the music fades to 55% of its volume over a few seconds and comes back when the doors open (`NIGHT_MUSIC_FACTOR`, `audio.setNight()` from `RestaurantScene.setOpen()`).
- **Dev.** `/?day=closed`, `/?daylen=60` as before.

## 6f. Chef collection

Added 2026-11-11 (long-term goal next to the Lab, and the first content tied to IAP). Every city of the tour has one famous chef (original characters, not real people). Chef cards go into one shared pool and the player chooses which chef to spend them on (changed on 2026-11-11 from cards tied to one chef, so the collection has a real choice): a chef the tour has reached joins for 1 card and then levels up for 2, 3, 5 and 8 cards (levels 2-5). Levels are permanent: they survive franchises like the Lab. The chefs button sits above the daily button in the bottom left corner of the room; a red "!" (and a hop) shows when a chef can be recruited or leveled up. The collection dialog shows the pool ("Chef cards: 9") and all ten chefs, each reached chef with a button naming the price of their next level (green when the pool covers it); the ones the tour has not reached yet are dark silhouettes with "Joins in <city>".

| Chef | City | Skill per level |
|---|---|---|
| Selim | Istanbul | Income +10% |
| Giulia | Rome | Kitchen speed +20% |
| Amélie | Paris | Waiter speed +20% |
| Karim | Cairo | Offline earnings +30 min |
| Priya | Mumbai | Daily reward, task and chest money +20% |
| Malee | Bangkok | Event rewards +20% (review lasts longer, bigger tour bus tips) |
| Kenji | Tokyo | Research speed +10% |
| Lucas | Rio de Janeiro | VIP tips +20% |
| Sofía | Mexico City | Rush per ad +30 min |
| Jordan | New York | Franchise stars +5% |

**Cards** come from:

- 1 card for every dish added to the menu (6 per city),
- 3 cards when franchising out of a city (for that city's chef),
- 1 card for a good review from the food critic,
- 2 cards from the daily chest,
- 5 cards in the starter pack (IAP).

A city on pace gives about 9-12 cards: enough to bring one chef to level 3-4, or to spread over several. Cards never expire. Numbers live in `CHEFS` / `CHEF` in the economy config, logic in `src/core/economy/chefs.ts`, the dialog in `src/game/ui/ChefsModal.ts`, the looks in `src/game/view/chefLooks.ts`.

Saves from before the collection (save version 1) are paid back once on load: 9 cards (6 dishes + franchise) per finished city, plus the dishes already on the menu in the current city. Saves from 1.3.0-1.4.1 kept cards per chef; those go into the pool.

### Second chefs (added 2026-12-01)

Every city has a second chef (twenty in all). They join for the same card costs once the tour has reached their city **and** the city's first chef is level 2; until then they are silhouettes ("Needs Selim Lv 2" or "Joins in Rome"). Their skills work on the newer systems, applied where each system computes its number:

| Chef | City | Skill per level |
|---|---|---|
| Emre | Istanbul | Cafe income +10% |
| Marco | Rome | Courier rate +10% |
| Chloé | Paris | Terrace seating rate +10% |
| Nour | Cairo | Running costs -1 percentage point (never below 0) |
| Arjun | Mumbai | Pantry stock lasts +10% longer |
| Ploy | Bangkok | Catering payouts +20% |
| Haruka | Tokyo | Cooking school classes 10% shorter (at least 25% of the length is kept) |
| Bruna | Rio de Janeiro | Bus stop payouts +15% |
| Diego | Mexico City | Barista's special +20% |
| Grace | New York | Parking drivers +10% |

The collection dialog is a scrolling list with one row per city and the two chefs side by side. The simulation does not count chef skills.

### Head chef on duty

One recruited chef is **on duty** (`chefs.dutyChef`, kept through franchises and saves; the first chef recruited goes on duty by itself, saves from before it get the highest-level chef once, and the dialog's "Put on duty" button changes it). The chef on duty adds +4% kitchen speed per level (up to +20%) on top of their own skill. In the scene they stand at the head of the pass in their own look, larger than the line cooks and in a toque with a gold band (the line cooks still follow the economy's staff count): they taste with a spoon, season with a flourish and plate. A name tag shows over them only while the kitchen is open in the drawer or after a tap. They go home at closing time.

**Signature dish:** while the game and the restaurant are open (never offline), every 3-5 minutes the chef lifts a glowing cloche overhead for 30 seconds. Tapping it pays 15 seconds of income plus 5 seconds per chef level (Rush and reviews count), coins fly to the HUD and the chef hops for joy. No ad. Logic and timing in `src/core/economy/signature.ts`, config in `CHEF.duty`. Dev: `/?duty=<chefId>`, `/?signature=1`.

## 6i. Running costs and savings (added 2026-12-01)

Wages, electricity, gas and water are modelled as a share of the **gross revenue** (`EXPENSES` in config: 20%, 5%, 4%, 3%, base total 32%). The income formula of the whole game is the **net** income at these base shares, so a new restaurant earns exactly what it did before, the player never goes into the red and nothing has to be paid by hand. Gross revenue (shown on the receipt) is `net / (1 - rate)`.

- **Savings upgrades** (Expand tab, rows 6-8, five tiers each, one tier per tap, cost in the city's cost scale, start over with a franchise; `SAVINGS` in config, `src/core/economy/expenses.ts`):
  - Energy (electricity 5% -> 1%): LED lighting, smart thermostat, efficient fridges, solar panels, battery storage.
  - Kitchen utilities (gas 4% -> 1.5%, water 3% -> 1%): efficient burners, water-saving taps, eco dishwasher, heat recovery, greywater system.
  - Staff planning (wages 20% -> 13%): shift planner, cross-training, staff app, self-order kiosks, loyal team.
- Each tier lowers its shares in equal steps. With everything bought the rate is 16.5% and `netMultiplier = (1 - rate) / (1 - 0.32)` = 1.23: a solid but not dominant late-run buy. The multiplier sits in `incomeMultiplier`, so live income, offline earnings, time skip, taps, VIP tips, events, buses and the sim all agree.
- **Receipt:** when the restaurant closes for the night while the game is open, a paper slip slides in under the day chip for 7 s (tap to dismiss; modals cover it): revenue, wages, electricity, gas, water, net profit and, with savings owned, a green "Saved by upgrades" line (`dayReceipt`). The net is the live income earned since the previous closing (taps, ad rewards and daily gifts are not counted).
- **Balance:** the sim bot buys savings by payback like any other upgrade. Because that is up to +23% income, `CITY.expectedBonusPerCity` went from 0.8 to 0.95. Greedy bot, time to a complete menu, before -> after: Istanbul 29m 1s -> 27m 27s, Rome 16m 35s -> 16m 50s, Paris 18m 22s -> 18m 47s, Cairo 18m 59s -> 19m 46s, Mumbai 18m 55s -> 17m 55s. The bot maxes all three tracks in every city.

## 6j. Pantry: buying the dishes' ingredients (added 2026-12-01)

Requested by a player: "you could buy the food ingredients the dishes need." Built as a **bonus, never a requirement**, so a player who is away never finds the restaurant stopped and the tuned numbers stay the baseline.

- **Fresh bonus:** while the pantry has stock every dish sells fresh, income x (1 + `PANTRY.freshBonus`) = +20%. With an empty pantry the restaurant sells at the plain price (exactly the numbers of 6i). The multiplier sits in `boostMultiplier` next to Rush and the critic's review, so live income, taps' tips, bus payouts and events see it; `baseIncomePerSecond` stays without it (VIP tips, daily rewards and the restock price are measured against the plain income).
- **Stock is seconds of service.** It drains 1:1 with real time, also offline. `earningsOver` integrates the bonus only over the stocked part of the interval (together with Rush and the review, over their own stretches), so offline earnings, the welcome-back reward and the time skip count it correctly.
- **Restock** fills the pantry to its capacity. Price = `restockCostFraction` (0.5) x freshBonus x plain income per second x seconds added x (1 - supplier discount): half of the extra income the bought seconds bring, so restocking pays by about +10% of income net while stocked (+12% with the top supplier). It is bought with one tap, a "nearly full" pantry (within 5% of capacity) shows FULL, and the very first restock of a save is free (the "starter crate"; `pantry.starterUsed`).
- **Suppliers** (`PANTRY.suppliers`, bought one tier at a time, costs in the city's cost scale, start over with a franchise):

| Tier | Supplier | Capacity | Restock discount | Price (x city scale) |
|---|---|---|---|---|
| 0 | Street market | 1 h | none | free |
| 1 | Wholesaler | 2 h | none | 5M |
| 2 | Local farm | 4 h | -10% | 300M |
| 3 | Organic farm | 8 h | -15% | 30B |
| 4 | Global importer | 12 h | -20% | 5T, unlocks auto-order |

- **Auto-order** (top tier, a switch in the pantry dialog): the pantry refills itself the moment it runs out, also offline. To keep the math exact and simple it is modelled as a continuous bonus net of the restocking cost, f x (1 - fraction x (1 - discount)) = +12%; the stock stays at capacity and money can never go below 0 (the net is always positive). While playing, a supplier's van still shows up every 4 minutes. The player's choice survives a franchise (it works again once the supplier is at the top tier).
- **Unlock:** the pantry appears when the second dish is on the menu (again after each franchise). Saves without a pantry start empty at tier 0.
- **UI:** a Pantry row on top of the Menu tab (the eight rows are the pantry and seven dishes): crate-of-vegetables icon, "Pantry" + supplier name, a stock gauge, time left and "+20% dish prices" (or "Empty: normal prices"), a Restock button (price, FREE, FULL). Tapping the row opens the Pantry dialog (stock and restock, the supplier ladder with an upgrade button, the auto-order switch at the top tier and a line of three typical ingredients of the city's cuisine, in all four languages). The upgrade hints (shimmer + gold dot on the Menu tab) point at a restock when the pantry is below 25% and affordable. Dev: `/?pantry=<seconds>` (opens the pantry and sets the stock), `/?supplier=<tier>`.
- **Scene:** a wooden shelf in the kitchen against the back wall (between the stairs door and the stove counter) whose crates of produce follow the stock: 6 crates when full down to one empty crate when dry (`src/game/view/pantryArt.ts`). A restock sends a green supplier van to the curb; its driver-worker steps out, the van drives on, and the worker carries a crate in through the door to the shelf (which fills when he puts it down) and walks back out. The van never waits for him, so it does not hold up traffic.
- **Reminder:** a "pantry empty" notification when the stock runs out while the player is away (not with auto-order); same anti-nag rules as 6c.
- **Balance:** the simulation cannot model offline time, so it assumes a player who is away 3 hours on average between sessions and refills at each session: the pantry is stocked min(1, capacity / 3 h) of the real time and every stocked second was paid for (`PANTRY.simAwaySeconds`, `pantrySimMultiplier` in `tools/sim/simulate.ts`; the bot buys supplier tiers by payback; top tier = always stocked). The tier prices were set so the bot buys tier 1 at about 2-5 min, tier 2 at 6-12 min, tier 3 at 14-24 min and tier 4 (auto-order) at 20-32 min in each city (roughly 20-25%, 40-50% and 60-75% of a city run for tiers 2-4). That is +3% income with the street market, +7% with the wholesaler and +11-12% from the local farm up. `npm run sim` city times were not re-tuned (the design decision is to keep the numbers as designed): time to a complete menu, before -> after: Istanbul 27m 27s -> 25m 24s, Rome 16m 50s -> 15m 57s, Paris 18m 47s -> 15m 11s, Cairo 19m 46s -> 17m 3s, Mumbai 17m 55s -> 15m 13s. `CITY.expectedBonusPerCity` stays 0.95; raise it (about 0.95 -> 1.0) if the cities should take as long as before.

## 6k. Onboarding and progressive unlocks (added 2026-12-01)

Playtesters found the first screen cluttered, so a new player sees only the restaurant, the money, the day chip, the goal card, the city pill, the gear and the Restaurant and Menu tabs. Everything else appears one feature at a time (`src/core/unlocks.ts`, pure and tested).

- **Ladder** (first city, with the bot's rough times; later cities and any save with stars unlock everything at once):

| Feature | Condition | About when |
|---|---|---|
| Expand tab | 2 dishes on the menu | dish 2, about 1m47s |
| Daily rewards button | the whole first-run guide is done (also when the player already has 2 dishes); the staff-help ad and scene events wait for it too | about dish 2 |
| Buy-amount button | any section at level 10 | early |
| Rush 2x and the "+" time skip | parking lot bought, or 3 dishes | parking about 2m18s, dish 3 about 8m30s |
| Lab tab | 3 dishes | dish 3, about 8m30s |
| Chefs button | 4 dishes | dish 4, about 15m |
| Shop button | 5 dishes, or any purchase owned | dish 5, about 18m45s |
| Stars pill | a Chef Star owned or a franchise possible | end of the first city |

- **Locked tabs** (Lab, Expand) keep their place but are dimmed with a padlock and no hint dots; pressing one shows a short note ("Opens with <dish>"). Other features are hidden until unlocked.
- **Reveal:** when something becomes due while playing, it pops in (scale 0 to 1), sparkles, plays the unlock sound and then a tap cue with a one-line caption points at it (tapping opens it). There is no banner. Only one unlock is revealed at a time, in ladder order: it waits until no cue is showing or queued, no dialog is open and no text is on screen, at least 2.5 s after it became due (the purchase celebration finishes first) and at least 40 s of game time after the previous reveal. An unlock is stored only when its reveal plays. Chef-card notes stay silent until the chefs button is revealed.
- **First-run guide:** (1) the busiest-section cue ("Busiest spot. Tap it!"), (2) a cue on that section's buy button ("Upgrade to serve faster"), which ends on a tap, a purchase or when the drawer shows other rows, (3) when the first new dish is affordable, a cue on the goal card ("New dish ready!"), (4) the first closing time shows its banner with "Closed: cleaning until 09:00" instead of the usual one. Guide cues go before reveal cues.
- **Text rule:** one short line at a time, never stacked. A caption is at most about six words, fades after about 4 s (the ring and the hand stay), and a cue waits while a dialog is open or a note or banner is on screen. This replaces the earlier rule that tips are wordless (section 5b's guidance cues): a cue may now carry one short caption.
- **Storage:** no save format change. Unlocks live in the save's `seenHints` as `unlock:<id>`, guide steps as `guide:upgrade`, `guide:dish` and `guide:night`. A save with the first tip seen but no unlock entries comes from before the ladder and gets everything (and the guide steps) marked silently; every save also silently gets what is due at load, so reveals only happen for things that become due while playing.

## 7. Economy math

All numbers live in `src/core/economy/config.ts`. Balance is checked with the simulation (`npm run sim`, or `/sim.html` on the dev server for charts).

- **Income/s** = `(soft flow × dine-in specialty bonuses + 0.5 × delivery orders/s × (1 + Quality)) × bill per customer × (1 + 0.1 × stars) × (1 + 0.25 × Secret Spices) × (1 + 0.5 × Famous Chain) × (1 + chef income bonus) × (2 with the Golden Kitchen) × net multiplier of the savings (1 to 1.23, section 6i)`
- **Section rate** = `baseRate × level × 1.5^milestones`. **Dish price** = `basePrice × level × 2^milestones`. Milestones: 10, 25, 50, 75, 100, 150, 200, …
- **Upgrade cost:** `cost(level) = baseCost × r^(level-1)`. Sections have r = 1.20–1.22 and dishes r = 1.25. Each section has its own curve, so the busiest section moves around as the restaurant grows (entrance and waiters early, kitchen and seating later).
- **Dish unlock costs** are calibrated so that each new dish arrives just as growth from the previous one starts to stall.
- **Cities:** every dish tier (`DISH_TIERS`) is reused in each city. In the n-th city prices are ×1000ⁿ (bigger numbers feel like progress) and all costs are ×1000ⁿ × (1 + 0.1 × 10n) × (1 + 0.95n), i.e. also scaled by the star bonus and part of the lab/perk bonus a player is expected to bring. Players get ahead of that scale in the first cities (they feel stronger), then cities settle at about 35-40 minutes. Local Suppliers lowers costs on top.
- **Prestige reward:** see section 6; +10% income per star.
- **Offline earnings:** income/s × time away, capped at 2 hours at first. The cap grows with Night Shift research (+1 h per level), Karim (+30 min per level) and the **Night Safe**, the last row of the Restaurant tab: 4 levels of +1 h each, bought with money (costs 2e4, 1e8, 3e10, 5e11 in the city's cost scale, i.e. around dish 2, 3, 5 and 6, so each level competes with the next dish). The Night Safe belongs to the restaurant and starts over with a franchise (`SAFE` in config). Applies both when the game was closed and when it was in the background; absences over 1 minute show a "Welcome back" dialog.
- **Saving:** every 10 s, after each purchase and when the game goes to the background. Saves are repaired on load (missing sections/dishes get starting values), so adding content later does not break old saves.
- **Big numbers:** plain JS numbers for now; they reach ~1e308, which covers the whole planned content. Switch to `break_infinity.js` only if later cities exceed that. Display: 1.5K, 3.2M, 7.8B, T, then aa, ab, …

### Bot policies and strategy (2026-11-20)

`npm run sim -- --policy all` runs three bots and prints city time, time to a complete menu and stars: **greedy** (best payback per cost), **even** (only ever upgrades the busiest section, like the old game) and **specialist** (kitchen, dining room and waiters run ahead until their specialty caps; the rest only under pressure). Targets: greedy and specialist within ~10% of each other in stars per hour, the even bot may be up to ~25-30% behind (ignoring specialties should cost something), and greedy stays within ~10% of the pre-flow baseline for cities 2-5 (time to a complete menu 16-19 min). The specialist ends with clearly bigger bonuses (about +26% Comfort, +29% Quality, +13% Service against +20 / +13 / 0 for greedy). The first city's star stop is noisy; compare its time to a complete menu (about 29 min against 33 min before).

The pantry (6j) adds a stocked-share model to the sim's income (about +10% from the local farm on); it shortens the first five cities by 7-19% against the numbers below, which were measured before it.

### Simulated pacing (greedy bot, active play, no ads)

The bot franchises once the menu is complete and its stars per hour peak. It keeps the Lab busy (Secret Spices / Local Suppliers, whichever finishes sooner) and picks Famous Chain whenever offered. The Lab runs on real time, so the simulation assumes the player is in the game a quarter of the time (`--lab 4`: 4 real seconds per second of play).

| City | Duration | Stars gained | Lab (Spices/Suppliers) at the end |
|---|---|---|---|
| Istanbul | 52m | 11 | 3/3 |
| Rome | 39m | 10 | 4/4 |
| Paris | 37m | 9 | 4/4 |
| Cairo, Mumbai | 35-36m | 9-10 | 5/4-5 |

The bot also opens delivery and buys couriers (section 3b); before delivery the same run took 57m, 40m, 44m, 34m, 36m. Before the Lab and perks every city took 1h 31m (each one a copy of the first). A player who barely leaves the game (`--lab 1`) sees 1h 3m, 51m, 48m, 46m. Prices grow ×1000 per city, so even many tours stay far below the 1e308 limit of plain JS numbers.

## 8. Rewarded ad placements

| Ad | Reward |
|---|---|
| Rush | 2x income for 4 hours, stackable (most important) |
| Time skip | Instant 1 hour of earnings |
| Offline earnings | Collect 2x/3x on return |
| Wandering customer / VIP tourist | Randomly appearing customer, big tip for watching an ad |
| Staff help (was "staff discount") | Free levels for the busiest section (15 min cooldown) |

Implemented (7a): Rush gives 2x income for 4 hours per ad and stacks up to 12 hours; its time keeps running while the player is away, so offline earnings use the boosted rate only for the Rush part. Time skip ("Extra cash") pays one hour of current income at once and then has a 30 minute cooldown; it is offered from a green "+" at the right end of the money counter, which turns grey while cooling down (tapping it then shows the time left). The welcome-back dialog offers "Collect 2x". Every ad starts from a dialog that shows the reward, and a skipped ad gives nothing. Rush time and the cooldown carry over through a franchise. Numbers live in `ADS` in the economy config.

Implemented (7b): a VIP guest (a food tourist with a sun hat and a star bubble) walks in after 4 minutes of play and then every 8-12 minutes (kept rare so ads never feel pushed), and waits near the door for 40 s. Tapping them offers a tip worth 15 minutes of income (Rush does not raise it) for an ad; saying no or ignoring them sends them away. The staff discount became **staff help** (added 2026-11-11, version 1.8.0, placement `staffHelp`): a discount is no use to a player who is short of money, so instead a small blue "+N" button with the ad icon sits on the bottleneck section's row. The ad hires those N levels for free: as many as 20 minutes of income would buy (less than a time skip). Then it waits 15 minutes (`staffCooldown`, saved, runs offline). At first the button showed only while the next level was unaffordable, but income is fast, so it blinked in and out within seconds; since 1.8.1 it stays until used (it follows the bottleneck from row to row). It stays hidden until the first bottleneck tip is seen. Code: `staffHelpLevels`, `useStaffHelp` in `actions.ts`, `ADS.staffHelp*` in config.

Added with the retention features: "Collect 2x" on the daily reward (`dailyDouble`, section 6d), doubling the tour bus tips (`busDouble`, section 6e) and halving the time left on a Kitchen Lab project (`labSpeedUp`, section 6b), saving a daily streak (`streakSave`, section 6d) and staff help (`staffHelp`, above). Each placement has its own ad unit in AdMob (`src/game/ads/adUnits.ts`).

Four more placements (2026-12-01), numbers in `ADS`: `schoolSpeedUp` halves the time left on the running cooking class (once per class, only with more than 5 minutes left; a small blue ad button with the time saved on the school row, `canSpeedUpClass`/`speedUpClass`, `schoolSpedUp` in the state, reset when the class is collected or by a franchise; it opens an offer dialog like the lab's). `pantryRestock` fills the pantry for free (an ad button under the Restock button in the pantry dialog, only while a restock would cost money: the starter crate is free anyway, and not with auto-order; no cooldown, the pantry has to drain first; `canAdRestock`/`adRestock`). `chefCard` gives 1 free chef card (a button next to the card count in the chef collection; 3 hour cooldown `chefCardCooldown`, saved, runs offline and survives a franchise; `canUseChefCardAd`/`useChefCardAd`). `franchiseBonus` adds 25% to the stars of a franchise (a second confirm button with the ad icon in the franchise dialog showing the boosted count; the franchise only goes on if the ad was watched; `pendingStars(state, bonus)` and the `starBonus` argument of `prestige` apply it to the star multiplier so rounding stays consistent). With "No Ads" all four grant at once. The buttons are the offers, only the school one has its own dialog.

## 8b. In-app purchases

Added 2026-11-11. Three one-time products (Google Play "one-time products", acknowledged and never consumed, so Play keeps them owned), sold in the Shop (button above Rush, bottom right of the room):

| Product id | Name | Content | Suggested price |
|---|---|---|---|
| `starter_pack` | Starter Pack (marked "best value") | 2 h of income at once, 8 h of 2x Rush (may go past the 12 h cap) and 5 chef cards; once | $1.99 |
| `golden_kitchen` | Golden Kitchen | Income x2 for good, in every city | $4.99 |
| `no_ads` | No Ads | Every rewarded ad's reward right away, without the ad (offers then say "Collect") | $3.99 |

Owned products are stored in the save (`purchases`) and move along with franchises. At every start the game asks Play which products the player owns and grants the ones the save does not have (a reinstall, a pending purchase that completed later); "Restore purchases" in the Shop does the same on demand. Prices come from Play in the player's currency. Refunds are not taken back for now. Billing: `@capgo/native-purchases` (Google Play Billing 9) behind `src/game/store/StoreService.ts`; the browser uses a fake store with Buy / Cancel / Fail buttons. Logic in `src/core/economy/shop.ts`, dialog in `src/game/ui/ShopModal.ts`.

The products must be created in Play Console (Monetize → Products → In-app products) with these ids before release; until then the Shop shows "Not available" on a phone. Purchases can only be tested on a build installed from a Play testing track with a license tester account.

**Consumable packs and the franchise kit (added 2026-12-01).** Product ids are split in core into `ONE_TIME_IDS` (`no_ads`, `golden_kitchen`, `starter_pack`, `franchise_kit`; `purchases` holds only these) and `CONSUMABLE_IDS`; the numbers live in `SHOP` in config.

| Product id | Type | Content | Suggested price |
|---|---|---|---|
| `chef_cards_small` | consumable | 10 chef cards | $0.99 |
| `chef_cards_big` | consumable, tagged "BEST VALUE" | 40 chef cards | $2.99 |
| `rush_day` | consumable | 24 h of 2x Rush (may go past the cap, like the starter pack) | $1.49 |
| `cash_crate` | consumable | 8 h of base income at once | $1.99 |
| `franchise_kit` | one-time, limited | 40 chef cards, 24 h of Rush and 14 h of income; on sale for 48 real hours after the first franchise | $2.99 |

- *Offer*: `franchiseOfferEnds` (epoch ms) in the state and the save, set by `prestige` only when the player has no stars yet (a real first franchise; saves that already have stars get no offer) and never again once the kit is bought. The Shop shows the kit on top of the Specials tab with a "LIMITED OFFER" ribbon, a live countdown ("Ends in 47:12:05") and an "x2.6 VALUE" badge (no fake old price: `kitValueMultiplier` prices the kit's contents at the packs' prices against its own price, from `SHOP.priceUsd`, rounded down to a tenth). After the first franchise, once the perk is picked and nothing else is up, `OfferModal` pops up once (Buy / Later); afterwards the Shop button carries a dot and the time left. Dev: `/?offer=1`.
- *Cash*: the cash in the starter pack, the kit and the Cash Crate counts seconds of `payoutIncome`, the larger of the base income and the city's floor income (`SHOP.incomeFloor`, from the sim bot's base income 8 minutes into each city: 3.3e5/s in city 0, 4.4e18/s in city 3; past the list it scales by the cities' cost scale), so cash bought right after a franchise is not worthless (an 8 h Cash Crate is about 16 minutes of a city's progress); the Shop and the offer show the same number that is granted.
- *Shop*: two tabs, Specials and Packs. A pack card shows its content with icons (chef cards, the Rush clock, coins) and the amounts; the money amount is real money in the current city.
- *Billing flow for a consumable* (`src/game/store/StoreService.ts`, `@capgo/native-purchases` 8.9.9): the purchase is made with `isConsumable: true` and `autoAcknowledgePurchases: false`, so the plugin leaves it unconsumed and unacknowledged; the game pays it out (`grantConsumable`), remembers the purchase token in `grantedTokens` (the last 50, kept through franchises), saves, and only then calls `consumePurchase`. At start-up and on "Restore purchases" every unconsumed consumable found by `getPurchases` is paid out unless its token is remembered, then consumed; one whose token is remembered is only consumed (the app was closed between saving and consuming). The plugin returns `purchaseToken` (the same value as `transactionId` on Android); without a token the game would find the purchase through the pending list instead of paying it out directly. The fake browser store keeps Buy / Cancel / Fail for every product and gives each purchase a test token.

## 9. Visual direction

- A **living restaurant scene** instead of a list screen: walking customers, waiters, steaming stoves.
- **Calm, not hectic**: the scene shows at most about one customer every two seconds and people walk unhurried; it should feel like a pleasant place to watch, never overwhelming. Big celebrations (banner + confetti) only for big moments; level milestones get a short note. Ads are always the player's choice.
- **Interface style: soft, glossy and lively** (like candy toys): the rounded Fredoka font with white text outlined in dark brown, chunky glossy pill buttons with a light rim and a dark outline, dark translucent counter pills with the icon overlapping their left end, soft gradient cards, and a red and cream striped awning as the HUD. Shared helpers live in `src/game/ui/style.ts`.
- Warm, saturated colors; palette changes per city (Istanbul: copper, pomegranate red, tile blue, saffron).
- Cute characters with soft shading and depth (painted in code into 2x textures, so they stay sharp when zoomed in).
- "Juice": particles, tweens, gentle number pop-ups; no screen shake.
- Upgrade panel rows carry painted round icons: one per section, one per dish (dishes share 14 shapes such as bowl, wrap, slice, with their own colors).
- **Sound** is synthesized with the Web Audio API (no files): soft mallet and bell effects for taps, coins, purchases, new looks, the VIP and ready goals; a relaxed 84 bpm café loop (electric piano, bass, brushes, a vibraphone tune from the second loop). Sound and music switch on and off in the settings (gear in the HUD) and pause in the background.
- Initial art is produced by Claude as vector graphics; the user reviews the product and gives feedback, technical direction stays with Claude.

## 10. Tech stack

- TypeScript + Phaser 3 + Vite
- Capacitor → Android (AAB)
- `break_infinity.js` (big numbers)
- `@capacitor-community/admob` (ads)
- Save: Capacitor Preferences (localStorage on web); cloud save later

## 11. Roadmap

1. ~~Concept, name, repo~~
2. ~~Project skeleton (Vite + Phaser + TS), empty scene~~
3. ~~Economy simulation script~~
4. ~~**Prototype:** one restaurant, 2–3 dishes, kitchen + waiters + dining room, staff automation, save/load, offline earnings~~
5. ~~Bottleneck visualization, cashier and dishwashing~~
6. ~~Prestige / franchise to new cities~~
7. ~~Rewarded ads (with test ad unit IDs)~~
8. ~~Android build with Capacitor, test on phone~~
9. Localization (EN/TR/FR/ZH done), release signing and store assets (done), Play Store release

## 12. Open questions

- Final list of dishes and cities
- Music/sound: synthesized in code for now (see section 9); real recordings later if needed

## 13. Idea notes (not decided)

Nothing in this section is built or committed to. Items move into the design above when they are picked.

### The street outside (noted 2026-11-08; steps 1-3 built 2026-11-12)

**Built (step 1, visuals only, economy unchanged):** the street lies in front of the restaurant, below the room. The front wall is cut low like a doll's house: a coping stone, the outer face in the city's material (stone, brick, stucco, painted wood panels or glazed tiles), the "Taste Tour" name board with the globe-chef emblem lit by two lamps, and a doorway between two posts. Below it the pavement (cobbles, slabs, bricks or Rio's black and white waves), a granite curb, a two-lane road with wheel tracks, a drain, a manhole, a zebra crossing and the city's center line (white dashes, double yellow in the Americas), and a strip of far pavement with bollards. Street lamps, a tree in an iron grate (round, palm, stone pine; cherry and jacaranda blossoms in Tokyo and Mexico City), a flower planter and a bin stand on the pavement. Traffic drives in both lanes (keeping left in Mumbai, Bangkok and Tokyo): cars, the city's taxis (yellow in Istanbul and New York with a checker band, pink in Bangkok, pink and white in Mexico City...), minibuses, tuk-tuks, kei cars and scooters; people walk by. Customers come along the pavement from either side and line up outside along the front wall (up to 8); a full line turns newcomers away. The entrance's style pieces stand outside (menu board, topiaries, lanterns on the door posts) and the menu decor adds a red runner and velvet ropes along the line. The camera opens on the room down to the line outside; the street is a drag away. Code: `src/game/view/street.ts`, `vehicles.ts`, `StreetLife.ts`, `streetThemes.ts`; `node tools/street/shot.mjs` takes dev screenshots.

**Built (step 2, parking and valet):** a parking lot lies across the street, behind the far pavement, opened from a new **Expand** panel tab (the later bus stop and second floor go there too). Before it is bought it is a fenced gravel plot with a covered P banner.

- *Economy* (`PARKING`, `VALET` in config, `parkingLevel`/`valet` in the state, both start over with a franchise): the lot opens with a one-time cost (5e3 in the city's cost scale, about 3 minutes into the first city, 1-1.5 minutes later), then levels cost like a section level (base 300, x1.21). Drivers come on top of walk-ins: the entrance's rate is walk-ins + drivers (`arrivals()`), so the lot widens the door without being a seventh term in the `min()`. Drivers spend 15% more, so the dining room's bill grows by the share of customers who came by car. Valet service is a one-time buy (3e8, from lot level 25, about 13 minutes into the first city): drivers +25% and they spend another 10% more. The sim's greedy bot ends a city at about +14% on the bill and city times stay as before (Istanbul ~55 min, later cities ~35 min).
- *Scene* (`ParkingLot.ts`, art in `lot.ts`, front views of cars in `vehicles.ts`): six slots, two open at first and one more every 10 levels (cones block the others). Cars leave the far lane at the entry driveway, drive along the one-way aisle (direction follows the city's side of the road) and swing into a slot facing the viewer; one to three guests get out, walk to the zebra, wait until the traffic stops for them and cross to the restaurant's pavement, where they walk to the line like everyone else. After 30-55 s the car backs out, leaves by the exit driveway and waits for a gap to join the traffic. Traffic now keeps its distance and stops at the zebra (`StreetLife.ts`). With valet service a stand with a striped umbrella stands at the lot's edge: cars stop there, the guests step out and the valet (burgundy jacket, cap) drives the car to a slot and walks back, and brings cars out again. Dev: `/?parking=30&valet=1`.

**Built (step 3, bus stop):** a bus stop on the restaurant's pavement, left of the door, bought in the Expand tab (third row) or by tapping the stop in the scene. The roof terrace (section 5) adds the fourth and fifth rows.

- *Economy* (`BUS_STOP` in config, `busStopLevel` in the state, starts over with a franchise, logic in `src/core/economy/busStop.ts`): opening costs 1e9 in the city's cost scale (about 34 minutes into Istanbul, 16-19 minutes into later cities), then levels cost like a section level (base 4e4, x1.24). Buses bring riders at `baseRate` 0.15/s at level 1 with section milestones (`busRate`), but riders only take the tables the steady flow leaves free: riders/s = min(bus rate, seating rate - throughput) (`busFlow`). A bus comes every 180 s while the game is open and pays its group at once: riders x bill x income multiplier x 0.6 (a lower bill each), times the boosts active when it arrives (`busPayout`). Buses stay outside the bottleneck math and do not pay offline; the sim counts their average (`activeIncomePerSecond`) and shows a Bus stop table. Tuned to about 9-10% of income, seat-limited about a third of the time, so seating upgrades matter again.
- *Panel*: the row shows riders/s and the timetable; when seats limit the riders it says "x of y riders/s: add seating" with a SEATS FULL tag.
- *Scene* (`BusStop.ts`, art in `stopArt.ts`, the bus in `vehicles.ts`): a pole with a round bus sign stands there from the start; opening the stop adds a glass shelter with a bench and a board counting down to the next bus. The bus (in the city's color, `bus` in `streetThemes.ts`) drives in on the near lane and stops with a door at the shelter (the traffic behind waits); the payout floats up with coins to the HUD, up to five riders step off behind the bus and walk in as normal customers (so a full dining room shows them queuing or turned away), then the bus drives on. The first bus comes 20 s after the game opens or the stop is bought. The left street lamp and the bin moved right to make room. Dev: `/?bus=20` opens a stop of that level with a bus in 3 s.

**Built (step 4, the street grows sideways: a wider block and the courier hub, 2026-12-01):** the world is no longer 1080 wide. `WORLD` in `layout.ts` runs from x -720 to 1800 (the building stays at 0..1080; its outer walls, `PIER`, are 48 wide), so there is a plot on each side. The camera opens exactly as before, can be dragged sideways (fling, clamp and pinch as before; the minimum zoom shows the whole width) and a small glowing chevron at the left and right edge of the room band shows while there is more world that way, until the player has dragged sideways once (`sideways` in the save's `seenHints`). The pavement, road, far pavement and the lot's ground, wall and gravel are painted across the whole width (`addWideArt` in `paint.ts` paints a strip in pieces of at most 1000 world px, so no texture passes 4096 px on low-end phones); the sky continues beside the building and the whole width carries one illustrated city panorama (`skylineArt.ts`, `Skyline.ts`): five rows of rooftops and greenery step down toward the viewer, darker and warmer toward the front, with per-city flavour (Bosphorus and minarets, terracotta roofs and umbrella pines, mansard roofs, palms and minarets, a pagoda and cherry trees, hills and water...), the terrace's landmark stays the hero; clouds drift, gull or pigeon flocks cross, pigeons sit on roofs, chimneys smoke, a ferry, balloon or plane passes now and then, trees sway, and at night the buildings turn to silhouettes with lit windows, a moon and twinkling stars. Customers appear and leave just past the restaurant's own stretch of pavement (`CUSTOMER_ENDS`); passers-by and traffic use the world's far ends (`STREET_ENDS`). Two more street lamps stand by the plots.

- *Left plot (x -720..-48)* (since step 2 the sidewalk cafe stands here and the bakery one plot further out): a bakery next door (`plotArt.ts`: striped awning, a display window of bread and cakes, flower boxes, bunting, a chalkboard and a bike; its windows glow at night, see `BAKERY_LIGHTS` in `DayLight.ts`) and more houses beyond it. Step 2 turns this plot into a sidewalk cafe.
- *Right plot (x 1128..1800)*: the courier hub's plot. Before the hub is bought it is gravel behind a construction fence with a hoarding of scooter posters and a "FOR SALE / COMING SOON" board (real text, so it follows the language); tapping it opens the hub row.
- *Economy* (`COURIER_HUB` in config, `hubLevel` in the state and the save, starts over with a franchise, logic in `src/core/economy/courierHub.ts`, the delivery formulas in `state.ts`): the hub needs delivery open at level 10 and costs 3e8 in the city's cost scale to open (about 6 minutes into a later city in the sim), then levels cost like a section level (base 5e5, x1.22). Each level adds scooters: the couriers' rate is multiplied by `1 + 0.02 x level` (up to x1.6, `hubRateMultiplier`), and a delivery order pays `0.5 -> 0.6` of a bill (`deliveryBillFraction`, full at level 40). Delivery still only gets the kitchen's spare capacity (section 3b), so the hub pays most for a kitchen with room to spare; the row says so with a KITCHEN FULL tag.
- *Catering orders* (`stepCatering`, `takeCatering`, `cateringPayout`): while the game is open and the doors are open (never offline, never saved, like the bus) a catering order (company lunch, wedding banquet, film set crew, birthday party, conference buffet) appears on the dispatch board 60 s after the hub opens and then every 4-6 minutes; if nobody takes it, it is gone after 60 s with no penalty. Tapping the hub (or the pointing bubble at the screen's edge while the hub is out of view) opens an offer: **Collect** sends a convoy of 3-5 scooters and pays `20 + 0.8 x (level - 1)` seconds of income (cap 45 s), **Collect 2x** does the same for twice as much after a rewarded ad (placement `cateringDouble`, left empty in `adUnits.ts` until the AdMob unit exists). Not counted in the daily or weekly tasks.
- *Scene* (`CourierHub.ts`, art in `hubArt.ts` and `scooterArt.ts`): a one-storey garage built like the restaurant, a cut-open room with a low front wall. The back wall holds a charging rack, a half-raised roll-up door onto a store room, and the dispatch board with its order cards; a pass-through counter and a doorway in the restaurant's right wall (the shared pier) lead to the kitchen. A red "TASTE TOUR EXPRESS" sign stands on the roof and lights up at night, with pools of light inside. Parked scooters grow with the level (3 + one per 5 levels, up to 8). Couriers still collect their boxes at the kitchen counter (up to 5 couriers with a hub), walk through the doorway to a bay, put on the helmet and ride out through the opening and down a ramp, along the curb side of the road with the traffic, off the screen at the edge, and come back from the far edge to park (the visible scooters follow the delivery rate). Before the hub opens the couriers behave as before (they walk out of the right side and are out of sight during the ride). A catering order pops up as a glowing golden ticket on the board with a bounce, a bubble floats over the hub, and the convoy leaves with confetti and coins.
- *Panel*: the Expand tab keeps seven rows: parking, valet, bus stop, **courier hub**, terrace, roof bar and one **Savings** row that opens a dialog (`SavingsModal.ts`) with the three savings tracks. Tapping the hub in the scene opens its row in the drawer (spot `hub`).
- *Sim*: the bot buys the hub and its levels by payback; catering counts as an average lump income (`cateringIncomePerSecond`, one order per 5 minutes collected, like the bus's riders). City times, before -> after: Istanbul 56m 0s -> 57m 58s, Rome 35m 29s -> 28m 21s, Paris 26m 35s -> 28m 47s, Cairo 37m 20s -> 35m 19s, Mumbai 26m 18s -> 26m 51s; the hub opens about 12 minutes into Istanbul and 6-7 minutes into later cities and ends at level 40, catering about 13% of the active income and delivery 9-26% of income at the end (it was 4-10% without a hub). A stronger hub made the bot starve the dining room to free kitchen capacity for delivery, which is why the multipliers stay modest.
- *Dev*: `/?hub=12` opens a hub of that level (and delivery), `/?catering=1` brings a catering order in a few seconds.

**Built (step 2, the sidewalk cafe and the parking wings, 2026-12-01):**
- *Left plot*: the bakery moved one plot out (`BAKERY` in `plotArt.ts`, half in the fog) and the plot beside the building (`CAFE_HOUSE` in `layout.ts`, 440 wide) is a shop for rent until bought: shutter down with a graffiti heart and a sun, the old sign's ghost, flyers and a hanging "FOR RENT / COMING SOON" board (`Cafe.ts`, `cafeArt.ts`). Once bought it is a cafe annex: a "CAFÉ" fascia, a striped awning in the restaurant's red and cream, a glass-front coffee bar (back wall with a chalk menu, shelves of cups and jars, pendant lamps; in front of the barista a counter with an espresso machine, a pastry case and diagonal glass shine), string lights, planters, an A-frame chalkboard and two bistro tables on the pavement (the terrace's table and chair art, scaled down). A barista (a `Person` inside a scaled holder) works behind the counter, espresso steam puffs rise, a cup sits on every occupied table. Night: lit window, awning and string lights (additive glows driven by `setLamps`); closed hours (the restaurant's): the door's shutter comes down, the chairs are stacked against the wall and the barista keeps wiping the counter.
- *Guests*: `StreetLife.walkerStop` lets some passers-by (`Cafe.stopChance`, doubled in the coffee rush) leave the lane, queue at the window (two queue spots), get a cup or a pastry bag (a bubble over their head) and in about half the cases sit at a table with a cup before walking on.
- *Economy* (`CAFE` in config, `cafeLevel` in the state, save and franchise reset; `src/core/economy/cafe.ts`, the income line in `state.ts`): the third income line after dining and delivery, it does not use the sections (the soft bottleneck is unchanged). Customers per second from a level curve like the parking lot (`cafeRate`), a bill is 30% of a dine-in bill (`cafeIncomePerSecond`), unlock cost in the city scale. The coffee rush: `cafeFactorAt` doubles arrivals in the morning phase (ramping down at its end) and is 0 while the restaurant is closed; offline income uses the plain rate (like the restaurant, the closed hours are priced into the costs), the day's live difference is in `dayBonusPerSecond` and its average in `dayAverageBonusPerSecond`.
- *Barista's special* (`stepBarista`, `takeBarista`, `baristaPayout`; like the bus and catering: only while the game is open, never saved): every 5-7 minutes a glowing cup bubble pops over the shop for 45 s (no penalty). Tapping it opens `BaristaModal` (a latte cup whose foam heart blooms with sparkles; "Serve", or "Serve 2x" after the `cafeDouble` rewarded ad) and pays 25 s of income (+0.6 s per level, cap 60 s); serving makes the barista hop and the heart rise out of the window.
- *Parking wings* (`PARKING_WINGS`, `wings` 0-2 in the state and save, reset by a franchise; `buyWing`, `canBuyWing`): two one-time unlocks beside the lot, left first (needs a lot of level 10 / 20), each raising the drivers per second by its `rateBonus` (+20% / +25%) in `parkingRate`; the EV corner also adds +5% to car bills in `arrivals`. Each wing has three more slots, a driveway of its own (`WING_DRIVEWAYS`; cars use the wing's driveway when it lies ahead in the direction of travel, so left-hand-traffic cities work) and, with valet service, its own valet stand. Left wing (`wingArt.ts`): dappled shade on the asphalt, a row of street trees behind the aisle, a ticket kiosk with a raised barrier, lamps. Right wing: green EV bays with bolts, three chargers with pulsing lights and a cable plugged into every parked car, a small solar carport over the last bay, lamps. A locked wing is a fenced gravel plot with a "COMING SOON" sign (`addLotClosed` with a range).
- *Panel*: the Expand tab has seven rows: **parking** (its detail shows an EXTRAS tag; tapping the row opens `ParkingModal` with valet service and both wings), bus stop, hub, **cafe**, terrace, roof bar, savings.
- *Sim*: the bot buys the cafe and the wings by payback; the coffee rush and the specials count as averages. The cafe ends a city at about 12% of the active income (tuned with `CAFE.costGrowth`, the level curve decides the share, not `baseRate`); city times with it: 51, 31, 27, 29, 25 minutes (before: 58, 28, 29, 35, 27).
- *Dev*: `/?cafe=10` (a cafe of that level), `/?barista=1` (a special right away), `/?wings=1|2` (opens the lot and that many wings).

**Built (step 3a, a street vendor per city, 2026-12-01):** visual life only, no economy, save or text changes. A street-food cart stands at the curb of the restaurant's pavement between the bus stop and the bin (`CART` in `StreetVendor.ts`, x 380): a simit cart in Istanbul, a gelato tricycle in Rome, a crêpe kiosk in Paris, a brass ful cart in Cairo, a chai cart in Mumbai, a skewer grill under an umbrella in Bangkok, a ramen yatai with noren and a red lantern in Tokyo, a green coconut cart in Rio, an elote cart in Mexico City and a hot dog cart in New York (spec table `vendorThemes.ts`, art `vendorArt.ts`). A vendor (`Person`) serves behind it, hot carts steam or smoke, umbrellas sway, a lamp or lantern glows at night and the vendor stays out in the closed hours. Some passers-by stop (at most two at a time) and walk on with the city's snack in a bubble; `StreetLife.walkerStops` is a list now (the cafe and the vendor). Tapping the cart makes the vendor hop and shows the snack with a sparkle (no reward). The street plan's event steps are done (3b and 3c).

**Built (step 3b, street musician event, 2026-12-01):** a fourth scene event kind, `musician` (section 6e; `EVENTS.musician` in config, `noteTip`/`noteStreakMultiplier` in `events.ts`, run by `RestaurantScene.startEvent()/tapForNote()/finishMusician()`). The busker (`Busker.ts`, a `Person` with a fixed look per city from `buskerThemes.ts`, painted instruments in `buskerArt.ts`, case, notes and glints in `buskerNotes.ts`) walks in from the pavement end nearest to the view and plays at `BUSKER_SPOT` (x 700, y 1304, between the lamps, clear of the cart and the bin). Notes are world objects of the room camera; `RestaurantScene.tapRoom()` asks `Busker.catchAt()` first, so a tap near a note (76 px) catches it instead of tipping. A caught note pops, drops a coin into the open case and sends a coin to the HUD; each of the first five brings a listener who stands in an arc and sways; at the end the busker bows, the listeners clap and join the door queue like any customer (open restaurant, room in the line) or walk on, and the busker packs up. If the busker is out of view the camera scrolls to them and `EdgeCues` shows a note bubble at the screen edge. `audio.busk(city, step)` plays the tune (per-city scale and timbre) and `audio.setDucked()` softens the city music. New hats in the people atlas (fez, fedora, black beret, turban, headband, boater, sombrero, flat cap) and `PersonLook` clothes. Dev: `/?event=musician`.

**Built (step 3c, rain shower event, 2026-12-01):** a fifth scene event kind, `rain` (section 6e; `EVENTS.rain` in config, `rainArrivalFactor`/`shelterTip`/`payShelterTip` in `events.ts`, run by `RestaurantScene.startEvent()/tapForShelter()/finishRain()`). The look is `Rain.ts` (420 pooled streaks in world space over the camera's view, hidden inside the building's dining-room rectangle so the terrace and everything outdoors is rained on; splash rings, puddles, a wet sheen on the road and a darker pavement that dry over 25 s; umbrellas and the water-drop bubble following people; the rainbow) with art in `rainArt.ts`; `DayLight.setWeather()` mixes a grey-blue multiply into the day's tint (also at night) and brings the lamps on a little, `Skyline.setOvercast()` darkens the clouds, `audio.setRain()` is a filtered-noise hiss on the sound bus and `audio.setDucked()` softens the city music. The economy: the scene multiplies the day's arrival factor by `rainArrivalFactor(rain.intensity)` (it fades with the rain), so `dayBonusPerSecond`, the entrance rates and the on-screen arrivals all follow. `StreetLife` gives walkers umbrellas (88%), walks them 1.3x faster, stops anyone from stopping at the cafe or the cart, spawns soaked walkers and hit-tests them (`soakedAt`, 90 px, first thing in `tapRoom` after the musician's notes); `RestaurantView.shelter()` sends the tapped person into the queue like a customer (open restaurant, room in the line) or on their way, and guests that arrive in the rain carry umbrellas to the door. Cars get no headlight change (the cars have no headlight art to switch). Dev: `/?event=rain`.


**Built (bakery partnership, 2026-12-01):** the bakery two plots out (`BAKERY` in `plotArt.ts`, partly past the world's left edge, so its door is the part the player sees) becomes a partner that supplies the cafe with fresh pastries.

- *Economy* (`BAKERY` in config, `bakeryLevel` in the state and the save, repaired in `parseSave` to 0 for old saves or a cafe below level 10, reset by a franchise; `src/core/economy/bakery.ts`): it needs the cafe at level 10 (`minCafeLevel`), costs 1e9 in the city's cost scale to open (about 20 minutes into Istanbul, 8-10 minutes into later cities in the sim), then levels cost like a section level (base 5e5, x1.22). Each level raises the cafe's bill by 1.5% (`bakeryBillMultiplier`, capped at +60% at level 40): `cafeIncomePerSecond` and the Barista's special payout (`baristaPayout`, `baristaIncomePerSecond`) both carry it. The coffee rush grows with fresh bread: the cafe's morning factor is 2 -> 2.5 once the partnership is open (`cafeMorningFactor`; `cafeFactorAt`, `cafeAverageFactor` and the day bonus functions take it). Offline income uses the plain rate as for the cafe. The multiplier also had to reach the specials because the cafe's own income line is only about 1% of the total; the specials are most of the cafe's share.
- *Panel*: the Expand tab now has eight rows (like the Restaurant tab), the **Bakery partner** row sits right after the cafe: "Cafe bills +18% - next level +1.5%", "Needs cafe level 10" while locked, a croissant-and-loaf icon. Tapping the bakery in the scene opens its row (spot `bakery`).
- *Scene* (`Bakery.ts`, art in `bakeryArt.ts`): once the cafe reaches level 10 a swaying "PARTNER?" board hangs over the bakery's door. After the partnership: a "Fresh for the cafe" sign with the globe-chef emblem (real text), a baker with a tall white toque in the doorway kneading before a warm oven glow (morning and dusk, flickering), and a bread tricycle where the bike stood. At every opening and then every 90 s (down to 60 s at level 40) a baker's apprentice walks out of the door carrying a tray of bread along the strip between the cafe's tables and the curb to the cafe's window, hands it in (the barista nods) and walks back. The cafe's pastry case shows only what deliveries brought: a veil over the painted pastries, ten little pastries that fill after a tray and run down as guests take pastry bags (`Cafe.setPartner/restock`, cosmetic). Closed hours: no deliveries, the baker goes home, the oven is dark. Tapping the bakery makes the baker hop with a puff of flour and a loaf bubble (no reward). Opening is celebrated with a banner and the room scrolls to it.
- *Sim*: the bot buys the partnership and its levels by payback (opens about 19 minutes into Istanbul, 8-10 minutes into later cities, ends at level 40). The cafe's share of the active income at the end of a city goes 11.8% -> 17.6%; city times, before -> after: Istanbul 51m 14s -> 50m 49s, Rome 30m 44s -> 28m 47s, Paris 27m 24s -> 26m 53s, Cairo 29m 15s -> 26m 37s, Mumbai 24m 46s -> 24m 7s.
- *Dev*: `/?bakery=10` (opens a cafe of level 10 and a partnership of that level).

**Built (urban farm, 2026-12-01):** the street block grows to the right (`WORLD` -720..2540; the first block, `LOT_RANGE`, keeps the parking lot and its wings, under the farm the far side of the road is a lawn with a bench and trees, `addFarmFrontage`). A glass greenhouse farm on the plot past the courier hub becomes a partner that grows produce for the pantry (6j).
- *Economy* (`FARM` in config, `farmLevel` in the state and the save, repaired to 0 without the pantry's second supplier tier, reset by a franchise; `src/core/economy/farm.ts`): needs the pantry open and supplier tier 1 (the wholesaler), costs 5e8 in the city's cost scale to open, then levels cost like a section level (base 3e5, x1.22). Each level adds 0.5% to the fresh bonus while the pantry is stocked, up to +20% at level 40 (20% -> 40%): `farmFreshBonus` feeds `freshBonus`/`freshCoverage`/`freshMultiplier`, so income, `earningsOver` and offline earnings get it. Restock cost and auto-order cost stay on the plain 20%, so the farm's share is pure gain.
- *Panel*: the Expand tab has nine rows (the farm sits between the hub and the cafe) and scrolls by dragging when its rows do not fit (any tab; a drag never presses a button, buttons fire on release inside a scrolling list). The pantry dialog shows "Fresh from the farm: +X%".
- *Scene* (`Farm.ts`, art in `farmArt.ts`): before the partnership a neglected yard (a greenhouse with missing panes, a chained gate, weeds) with a swaying "PARTNER?" board once the supplier is good enough. After: whole glass, a farmer in overalls and a straw hat who waters and picks, crops planted by level (stages 1/10/25/40), a signboard, crates, pink-violet grow lights at night, a windmill. Every 100 s (60 s at level 40) while open and the pantry has stock a farmhand pushes a cart to the restaurant door and carries a crate to the pantry shelf.
- *Sim*: the bot buys the farm by payback (opens ~17 min into Istanbul, 8-9 min later, ends at level 40). City times, before -> after: Istanbul 50m 49s -> 47m 33s, Rome 28m 47s -> 27m 11s, Paris 26m 53s -> 23m 55s, Cairo 26m 37s -> 23m 38s, Mumbai 24m 7s -> 23m 47s.
- *Dev*: `/?farm=10`.

**Built (cooking school, 2026-12-01):** the world grows to the left (`WORLD` -1500..2540; the bakery is no longer at the edge). A handsome old two-storey house past the bakery (`SCHOOL_HOUSE`, 560 wide) becomes a partner that trains chefs. Across the street a small paved square with a drinking fountain, a bench and two trees (`addSchoolSquare`) replaces the lot's end; the lot and its wings keep `LOT_RANGE`. The sky tiles, the skyline panorama, the wall and the houses follow the world width.
- *Economy* (`SCHOOL` in config, `schoolLevel` and `schoolProgress` in the state and the save, repaired in `parseSave` (level 0 without a recruited chef, progress capped at the class length), both reset by a franchise; `src/core/economy/school.ts`): it needs the chef collection on the ladder (`chefsUnlocked`, the same condition as unlocks.ts) and one recruited chef, costs 2e9 in the city's cost scale to open, then levels cost like a section level (base 8e5, x1.22). A class runs on real time, also offline (`advanceSchool` is called from `passTime`), 2 h at level 1 falling linearly to 45 min at level 40, then flat; when it is over it waits graduated (progress stops at the full length) until it is collected: 1 chef card (2 from level 25), doubled by the `schoolDouble` rewarded ad (free without ads), through `collectClass`, and the next class starts. The school pays in cards, not income, so no income formula changed.
- *Reminder*: kind `school` in `src/core/notifications.ts` ("Your cooking class has graduated") for a class that finishes while the player is away, with the usual quiet hours and spacing.
- *Panel*: the Expand tab has ten rows (the scroll handles it); **Cooking School** sits after the bakery: "Class: 1:12:00 left - +1 per class", or "Graduated! Tap to collect" with a highlighted row (a tap on the row opens the dialog). Tapping the school in the scene opens its row.
- *Scene* (`School.ts`, art in `schoolArt.ts`): before the partnership boards over the ground-floor windows, and once a chef is recruited a "COOKING SCHOOL PARTNER?" board over the door. After it: a teaching kitchen behind the windows with an instructor in a tall toque in front of a recipe chalkboard and students in white jackets at their stations (flames, steam; one more student at levels 10, 25 and 40), lit upper windows (a library, a classroom), a sign with the restaurant's emblem and a clock over the door that fills with the class. A graduation: the students walk out, toss their toques with confetti, a glowing mortarboard bubble floats over the school until the cards are collected (`SchoolModal`: the cards with the chef-card look, Collect and Collect 2x). Night: lit windows (the ground floor only while the restaurant is open); while it is closed the students go home but the class goes on.
- *Sim*: the bot opens the school once it costs 4% of its money and levels it the same way (the chef is only assumed for the requirement; no chef skill is counted, so city times are unchanged: 47m 33s, 27m 11s, 23m 55s, 23m 38s, 23m 47s before and after). It opens 12-22 minutes into most cities; the cards it earns are few because only play time counts (classes are 2 h long), which is the point of the reminder.
- *Dev*: `/?school=10` (opens the school at that level and recruits a chef), `/?graduate=1` (the class graduates in a few seconds).

**Next steps (not built):** lunch and dinner waves for the street, more plots further out (left of the school or right of the farm).

**Original note:**

A bigger scene with a street in front of the restaurant, where customers visibly arrive on foot, by car and by bus, each with its own rhythm and upgrades.

**Scene.** The door is on the left wall and customers already spawn just outside it, so the street extends the world to the left of the room (about 600-700 px: pavement, road, parking, bus stop). In portrait the room already fills the width, so the street is reached by dragging the camera; a small arrow or a short automatic pan announces a bus. Each city keeps its palette and can get its own vehicles (Istanbul dolmuş, New York yellow cab, Bangkok tuk-tuk, Rome scooter).

**Three ways to arrive.**

| | Rhythm | Character | Limited by |
|---|---|---|---|
| On foot | Steady, one by one | The base flow, normal bill | Entrance level |
| By car | Steady but slower, 1-4 people per car | Higher bill or a tip | Parking spaces, how long a car stays |
| By bus | Timed, a group of 8-12 at once | Lower bill each, big total | Free seats when it arrives |

**Mechanics to choose from (each can be added on its own).**

- *Parking:* a lot that grows with upgrades (more spaces, then a second row or a multi-storey). A full lot makes cars drive past, which is a visible symptom like the door queue.
- *Valet:* bought once parking reaches some level. Cars are handed over at the door, so spaces turn over faster and car customers tip. A rewarded "valet shift" (more capacity for 15 minutes) is a possible ad placement.
- *Bus timetable:* a sign at the stop counts down to the next bus (every 3-5 minutes), which gives the player a reason to get seats ready. Upgrades: more frequent buses, group tables.
- *Tour bus event:* the existing event (section 6e) can arrive on the real street instead of appearing at the door.
- *Lunch and dinner waves:* built, see section 6g.
- *Delivery:* the couriers of section 3b already walk out on the right; with a street they could leave on mopeds.

**How it fits the economy.** Income is `min(section rates) × bill` and offline earnings depend on that being a steady rate, so:

- Walkers and cars stay inside the rate: entrance rate = walkers + min(cars wanted, parking capacity). Parking must not be a seventh section in the `min()`, because a full lot only stops cars and walkers still come in.
- Buses stay outside the rate, as a lump payment worth the group's bills, limited by free seats. That is the simplest model: no change to the bottleneck math, and buses do not pay offline.
- Any change to the entrance rate needs a new balance pass with `npm run sim`, and old saves need starting values for the new levels.

**Rules to keep.** Nothing spends the player's money by itself, so valet and parking are upgrades the player buys. The scene stays calm (section 9): a bus group walks in as a short line, not a crowd.

**Suggested order.** 1) The street as pure visuals, with the economy unchanged, to judge the look. 2) Parking and valet. 3) Timed buses. 4) City vehicles and waves.

**Open questions.** Should the street be visible by default on tall screens? Do parking and valet get their own panel tab or rows under Entrance? Does the street grow visually with the entrance level from a quiet road to a busy one?
