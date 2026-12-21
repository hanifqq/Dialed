# Dialed v1.0 (MVP) Design Document

Date: 2026-12-22
Status: Approved
Platform: Mobile-first Offline PWA (React + TypeScript + Vite)

## 1. Intent and Overview

Dialed is a fast, offline-first pocket coffee brewing cheatsheet and interactive scale-side timer for home brewers, enthusiast dialers, and home baristas. Instead of reading static notes or doing mental math while water heats, users pick a method, adjust dose, ratio, temperature, grind size, or ice placement, and immediately see every updated pour weight, timer checkpoint, ice split, espresso yield, or drink layer.

### Core Philosophy
- Cheatsheet First: the entire recipe fits cleanly on one scannable mobile card (`390x844`) before tapping Start Brew.
- Zero Mental Math: every parameter edit recalculates downstream values in real time (`<50ms`).
- Single-Variable Dial-In: Troubleshoot maps tasting notes and recorded brew times to distinct single-variable one-tap adjustments rather than shifting multiple variables at once.
- Modular Schema: v1 ships with Hot V60, Japanese Iced V60, Espresso, and Basic Drink Mixing on a data-driven recipe structure ready for AeroPress, Chemex, Kalita Wave, French Press, and Cold Brew later.

### Goals
- Launch to active timer in under 15 seconds (two taps from app launch).
- Run 100% offline with zero network dependency after initial load.
- Keep one auto-saved live recipe per method with one-tap Reset to Default and a brief dial-in note.
- Sync grinder clicks and microns seamlessly across edits and Troubleshoot fixes.
- Provide a high-contrast, glare-free Dark Brew Mode optimized for sitting beside a digital coffee scale.

### Non-Goals (Out of Scope for v1)
- User accounts, authentication, or cloud sync.
- Multi-bag bean profiles, roast date tracking, or brew history logs (Phase 2).
- User-defined custom grinder calibration curves (Phase 2).
- Additional brew methods: AeroPress, Chemex, Kalita Wave, French Press, Cold Brew (Phase 3).
- Bluetooth scale pairing, live flow-rate graphs, or shareable visual recipe cards (Phase 4).

### Anti-Goals
- Long scrolling forms that push the pour table or Start Brew button below the fold on mobile.
- Troubleshoot actions that mutate grind, temperature, and ratio simultaneously.
- Blocking first paint on async storage initialization or network font fetches.
- Relying on unsupported browser APIs (such as `navigator.vibrate` on iOS Safari) in ways that break timers or throw errors.

## 2. Constraints and Technical Targets

| Area | Target / Constraint |
| :--- | :--- |
| Target Platform | Mobile-first responsive PWA (iOS Safari, Android Chrome, desktop browsers), developed and verified locally on Windows. Thin platform adapter boundary keeps Capacitor wrapping straightforward later for App Store distribution and Phase 4 BLE scales. |
| Performance | Time to First Brew `<15s`; all parameter recalculations `<50ms` (synchronous pure TypeScript math). |
| Offline Caching | `vite-plugin-pwa` with Workbox precaching of app shell, icons, manifest, and static assets. |
| Wake Lock | Screen Wake Lock API (`navigator.wakeLock.request('screen')`) held while Brew Mode timer is active or paused; released on unmount or completion; re-acquired automatically on `visibilitychange`. Silent graceful fallback when unavailable. |
| Audio & Haptics | Synthesized Web Audio API chimes (zero external audio files, unlocked on the Start Brew user gesture) firing 3 seconds before each pour window and at step start. Optional `navigator.vibrate([40])` on supported browsers (Android Chrome), silent no-op on iOS Safari. |
| UI Quality | Enforce WCAG AA contrast across Light/Dark themes and WCAG AAA contrast in Dark Brew Mode, minimum `44px` touch targets (`48px` on Adjuster sheet steppers), zero horizontal overflow at `360px+` widths, and crisp tabular monospace digits. |

## 3. Architecture Approaches Considered

### Approach 1 (Selected): Pure TypeScript Domain Engine + Zustand + Tailwind CSS v4 + Motion + React Router + vite-plugin-pwa + Vitest
- `src/engine/` holds pure, zero-UI TypeScript modules for filter math, Pretty Numbers rounding, grinder calibration, espresso math, drink mixing, and troubleshooting. All rules are tested directly with Vitest.
- Zustand manages live state with synchronous versioned persistence (`localStorage` key `dialed:v1`) behind a thin `StorageAdapter` interface (`getItem`, `setItem`, `removeItem`). First paint renders in one frame offline, and Phase 2 can swap the adapter to IndexedDB without touching UI components.
- `motion` (`motion/react`, Framer Motion v12) powers compositor-only micro-interactions, shared `layoutId` liquid toggle pills, `AnimatePresence` sheets, and reduced-motion-safe feedback.
- React Router (`HashRouter`) provides natural mobile back-swipe navigation across `/`, `/brew/:methodId`, `/brew/:methodId/timer`, `/mix`, and `/mix/:drinkId` with zero-config static hosting and full Capacitor compatibility.
- A drift-free timer hook anchors elapsed time to `performance.now()` (updated via `requestAnimationFrame` while visible and `setInterval` fallback safety) so paused/resumed sessions and brief background throttling never lose accuracy.
- Governing local UI/UX skill suite enforced during implementation: `glassmorphism`, `micro-interaction`, `60fps-animation`, `accessible-animation`, `ui-ux-pro-max`, `antislop`, `antislop-ui`, `antislop-human`, and `antislop-layoutmobile`.

### Approach 2 (Rejected): XState Timer State Machines + Dexie IndexedDB
Formal state machines and IndexedDB offer strict transition modeling and upfront history storage, but add bundle weight and async hydration delay before first paint that work against the fast v1 cheatsheet goal.

### Approach 3 (Rejected): Zero-Dependency React Context + CSS Modules
Smallest dependency footprint, but slows down building responsive thumb-zone bottom sheets, three-theme design tokens, and clean persistent slices with Undo snapshots.

## 3.5 Peer-Reviewed Coffee Science Foundation

Dialed's defaults, pour technique prompts, espresso presets, and two-axis Troubleshoot engine are grounded in peer-reviewed coffee extraction research. The main cheatsheet stays distraction-free; users can inspect concise citations via an optional `"Why?"` toggle on each Troubleshoot symptom card and a `"Science & Sources"` modal inside Settings.

| Source | Core Finding | How Dialed Uses It |
| :--- | :--- | :--- |
| Cotter, Batali, Frost, Ristenpart, & Guinard (2021–2023), *Journal of Food Science* (UC Davis Coffee Center, Brewing Control Chart 2.0) | Sensory profile separates along two continuous axes: Extraction Yield (`EY %`, low = sour/acidic, high = bitter/astringent) and Strength (`TDS`, low = watery, high = heavy). | Two-axis Troubleshoot model: Grind, Temp, and Time steer extraction; Brew Ratio steers strength. |
| Batali, Ristenpart, & Guinard (2020), *Scientific Reports* | Water temperature (`87–93°C`) has negligible independent sensory impact when TDS and EY are held constant; temperature chiefly governs dissolution kinetics (extraction speed). | Lists Grind Size as the primary extraction lever and Water Temp (`±2°C`) as a fast kinetic adjustment. |
| Cameron, Hendon, Foster, et al. (2020), *Matter* ("Systematically Improving Espresso") | Grinding too fine raises puck resistance and induces inhomogeneous channeling, lowering EY while causing simultaneous sour + bitter astringency; coarser grinds and slightly lower dose restore uniform flow. | Adds the **`Turbo` espresso style preset** (`1:2.5`, coarser grind, `15–22s`) and the counterintuitive `"Grind coarser / Lower dose"` fix for channeling. |
| Moroney, Lee, & O'Brien (2015, *Chemical Engineering Science*; 2016, *SIAM J. Appl. Math.*) | Double-porosity percolation (rapid surface wash + slow intra-grain diffusion) coupled with fines migration clogging the paper filter wall. | Grounds `Drawdown Too Slow (Stalled)` fixes: coarser grind, fewer pours, gentler swirling. |
| Wang & Lim (2014, *Food Research International*); Smrke et al. (2018, ZHAW Coffee Excellence Center) | Roasting creates trapped CO₂ released rapidly after grinding; hydrophobic CO₂ pockets repel water and drive uneven extraction. | Grounds dose-anchored `2.5x–3x` bloom (`0:00–0:45`) with gentle saturation swirl. |
| Thermal Quenching & Volatile Retention (Flash-Chilled Filter Physics) | Hot percolation extracts balanced acids and aromatics while rapid ice quenching drops vapor pressure to retain volatile top-notes and curb thermal staling. | Explains `Ice Last (Flash-Chill)` vs `Ice First` in Japanese Iced V60 and Settings sources modal. |

## 4. Data Models and Modular Schema (`src/engine/types.ts`)

```ts
export type BrewMethodId = 'hot-v60' | 'japanese-iced-v60' | 'espresso';

export type DrinkId =
  | 'americano'
  | 'cafe-latte'
  | 'cappuccino'
  | 'flat-white'
  | 'cortado'
  | 'iced-shaken-espresso';

export type PourCount = 3 | 4 | 5;
export type IcePlacement = 'ice_first' | 'ice_last';
export type ShotSize = 'single' | 'double' | 'quad';
export type EspressoStyle = 'ristretto' | 'normale' | 'lungo' | 'turbo' | 'custom';
export type DrinkMode = 'hot' | 'iced';
export type DrinkLockMode = 'shots' | 'cup';
export type ShotCount = 1 | 2 | 4;
export type CupSizeOz = 8 | 12 | 16;

export interface PourTemplateStep {
  label: string;
  start_s: number;
  end_s: number;
  note: string;
}

export interface IceConfig {
  placement: IcePlacement;
  hot_water_pct: number; // 45..80
  server_ice_pct: number; // 100 - hot_water_pct
  serving_ice_g: number; // outside brew ratio math
}

export interface FilterRecipeConfig {
  id: 'hot-v60' | 'japanese-iced-v60';
  category: 'filter';
  name: string;
  dose_g: number;
  ratio: number;
  water_temp_c: number;
  grind_microns: number;
  bloom_multiplier: number; // 3.0 Hot V60, 2.5 Japanese Iced V60
  pour_count: PourCount;
  pretty_numbers: boolean;
  ice_config?: IceConfig;
  target_drawdown_min_s: number;
  target_drawdown_max_s: number;
  baseline_grind_microns: number;
  base_pour_templates: Record<PourCount, PourTemplateStep[]>;
}

export interface EspressoRecipeConfig {
  id: 'espresso';
  category: 'espresso';
  name: string;
  shot_size: ShotSize;
  style: EspressoStyle;
  dose_g: number;
  ratio: number;
  water_temp_c: number;
  grind_microns: number;
  pre_infusion_s: number; // 0..15, 0 disables pre-infusion
  target_time_min_s: number;
  target_time_max_s: number;
}

export type RecipeConfig = FilterRecipeConfig | EspressoRecipeConfig;

export interface DrinkLayer {
  id: string;
  label: string;
  ingredient: 'espresso' | 'water' | 'milk' | 'foam' | 'ice' | 'syrup';
  note: string;
}

export interface DrinkRecipeConfig {
  id: DrinkId;
  name: string;
  available_modes: DrinkMode[];
  mode: DrinkMode;
  lock_mode: DrinkLockMode;
  shot_count: ShotCount;
  cup_size_oz: CupSizeOz;
  espresso_per_shot_g: 18;
  ratio_override?: number; // e.g., Americano water ratio 4.0..5.0
  layers: Partial<Record<DrinkMode, DrinkLayer[]>>;
}

export interface MethodRuntimeMeta {
  dial_in_note: string;
  last_recorded_time_s: number | null;
  updated_at: number;
}

export interface MethodState<T extends RecipeConfig = RecipeConfig> {
  recipe: T;
  meta: MethodRuntimeMeta;
}

export interface DrinkState {
  recipe: DrinkRecipeConfig;
  meta: {
    dial_in_note: string;
    updated_at: number;
  };
}

export interface UserPreferences {
  grinder_id:
    | 'timemore-c5-esp'
    | 'comandante-c40'
    | '1zpresso-k-ultra'
    | 'niche-zero'
    | 'generic-microns';
  temp_unit: 'C' | 'F';
  theme: 'system' | 'light' | 'dark';
  sound_enabled: boolean;
  haptics_enabled: boolean;
}

export interface PersistedStateV1 {
  version: 1;
  methods: {
    'hot-v60': MethodState<FilterRecipeConfig>;
    'japanese-iced-v60': MethodState<FilterRecipeConfig>;
    espresso: MethodState<EspressoRecipeConfig>;
  };
  drinks: Record<DrinkId, DrinkState>;
  preferences: UserPreferences;
}
```

### Safe Parameter Bounds
- Filter Dose: `10g` to `60g` (step `0.5g`).
- Filter Ratio: `1:10` to `1:20` (step `0.5`).
- Water Temp (Filter & Espresso): `80°C` to `100°C` (step `1°C`; converted to `°F` for display only, stored internally in `°C`).
- Filter Grind: `350 µm` to `1200 µm`.
- Iced V60 Hot Water %: `45%` to `80%` (step `1%`).
- Iced V60 Serving Glass Ice: `0g` to `300g` (step `10g`).
- Espresso Dose: `7g` to `40g` (step `0.5g`).
- Espresso Ratio: `1:1.0` to `1:4.0` (step `0.1`).
- Espresso Grind: `150 µm` to `450 µm`.
- Espresso Pre-Infusion: `0s` to `15s` (step `1s`).

## 5. Calculation Engine Specifications (`src/engine/`)

### 5.1 Pour-Over and Japanese Iced V60 (`filterCalculator.ts`)

1. Total liquid and hot/ice split:
   - `totalLiquid_g = dose_g * ratio`
   - Hot V60: `hotWater_g = totalLiquid_g`, `serverIce_g = 0`
   - Japanese Iced V60:
     - `hotWater_g = totalLiquid_g * (ice_config.hot_water_pct / 100)`
     - `serverIce_g = totalLiquid_g - hotWater_g`
     - `serving_ice_g` stays strictly outside `totalLiquid_g` (glass ice only).
     - `hot_water_pct + server_ice_pct === 100`.

2. Bloom and pour distribution:
   - Raw bloom = `Math.min(dose_g * bloom_multiplier, hotWater_g * 0.45)`.
   - Remaining water = `hotWater_g - bloom`.
   - Split remaining water evenly across `pour_count - 1` subsequent pours.

3. Pretty Numbers rounding algorithm (`round5(n) = Math.round(n / 5) * 5`):
   - When `pretty_numbers === false`: round each cumulative target to the nearest `1g` (`Math.round`), ensuring `finalTotal = Math.round(hotWater_g)` and strict monotonicity; compute step delta as `cum[i] - cum[i-1]`.
   - When `pretty_numbers === true`:
     - Let `snappedTotal = round5(hotWater_g)`. If `Math.abs(snappedTotal - hotWater_g) / hotWater_g <= 0.02`, set `finalTotal = snappedTotal`, else `finalTotal = Math.round(hotWater_g)`.
     - Snap bloom cumulative to `Math.max(15, round5(rawBloom))`.
     - For each intermediate pour `i` (from `1` to `pour_count - 2`), snap the raw cumulative target to the nearest `5g`, then clamp strictly inside `[prevCum + 5, finalTotal - 5 * remainingSteps]` where `remainingSteps = (pour_count - 1) - i`.
     - Force last cumulative target to `finalTotal`.
     - Recompute each step's pour delta as `cum[i] - cum[i - 1]` (with `cum[-1] = 0`).
     - Invariant: sum of deltas equals `finalTotal`, and `finalTotal` stays within `±2%` of raw `hotWater_g` whenever snapped to `5g`.

4. Default recipe anchors:
   - Hot V60 (`17g`, `1:15`, `93°C`, `650 µm`, `bloom_multiplier: 3.0`, `4 pours`, `pretty_numbers: false`):
     - `0:00–0:45` Bloom: `+51g` (`51g` total) — Spiral from center, swirl 3x, wait.
     - `0:45–1:15` Pour 2: `+68g` (`119g` total) — Slow concentric circles.
     - `1:15–1:45` Pour 3: `+68g` (`187g` total) — Slow concentric circles.
     - `1:45–2:15` Pour 4: `+68g` (`255g` total) — Gentle center pour. Swirl 1x at 2:20.
     - Drawdown target: `2:30–2:45` (`150–165s`).
   - Japanese Iced V60 (`20g`, `1:13.5`, `88°C`, `500 µm`, `bloom_multiplier: 2.5`, `63% hot / 37% ice`, `serving_ice_g: 100`, `ice_last`, `3 pours`, `pretty_numbers: true`):
     - `totalLiquid_g = 270g`, `hotWater_g = 170.1g -> 170g`, `serverIce_g = 100g`.
     - `0:00–0:45` Bloom: `+50g` (`50g` total) — Spiral pour, swirl 3x.
     - `0:45–1:15` Pour 2: `+60g` (`110g` total) — Slow concentric circles.
     - `1:15–1:45` Pour 3: `+60g` (`170g` total) — Gentle center to edge, swirl 1x at 1:50.
     - Drawdown target: `2:05–2:20` (`125–140s`).
     - Post-drawdown prompt for `ice_last`: Flash chill with `+100g` server ice and `20s` swirl.

5. Pour count templates (`3`, `4`, `5` pours):
   - Hot V60 `3 pours`: Bloom `0:00–0:45`, Pour 2 `0:45–1:20` (slow concentric circles), Pour 3 `1:20–2:00` (gentle center to edge, swirl 1x at 2:05). Drawdown `2:15–2:35`.
   - Hot V60 `4 pours`: Default template listed above. Drawdown `2:30–2:45`.
   - Hot V60 `5 pours`: Bloom `0:00–0:45`, Pour 2 `0:45–1:10`, Pour 3 `1:10–1:35`, Pour 4 `1:35–2:00`, Pour 5 `2:00–2:25` (gentle center finish, swirl 1x at 2:30). Drawdown `2:45–3:05`.
   - Iced V60 `3 pours`: Default template listed above. Drawdown `2:05–2:20`.
   - Iced V60 `4 pours`: Bloom `0:00–0:45`, Pour 2 `0:45–1:10`, Pour 3 `1:10–1:35`, Pour 4 `1:35–2:00` (swirl 1x at 2:05). Drawdown `2:15–2:30`.
   - Iced V60 `5 pours`: Bloom `0:00–0:45`, Pour 2 `0:45–1:05`, Pour 3 `1:05–1:25`, Pour 4 `1:25–1:45`, Pour 5 `1:45–2:05` (swirl 1x at 2:10). Drawdown `2:25–2:40`.

6. Grind size drawdown hint:
   - Compare `grind_microns` against `baseline_grind_microns` (`650 µm` Hot V60, `500 µm` Iced V60).
   - `delta_s = Math.round(((baseline_grind_microns - grind_microns) / 45) * 10)`.
   - Shift expected drawdown estimate by `delta_s` (clamped so `min >= 90s`).
   - Show a compact hint pill whenever `Math.abs(delta_s) >= 5`:
     - Finer: "Finer grind: expect slower drawdown (~M:SS–M:SS)".
     - Coarser: "Coarser grind: expect faster drawdown (~M:SS–M:SS)".

### 5.2 Grinder Calibration and Formatter (`grinderEngine.ts`)

All grinder click conversions are approximate references, labeled clearly as such in the Settings sheet and Grinder Adjuster sheet. Every preset converts both ways (`micronsToSetting` and `stepSettingByClicks`) using a single linear calibration definition.

| Preset ID | Display Name | Format | Formula (Microns ↔ Setting) | Bounds | Anchors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `timemore-c5-esp` | Timemore C5 ESP | `rotation.number.subclick` (50 clicks/rot, 5 sub/num) | `clicks = round((µm + 550) / 15)`; `µm = clicks * 15 - 550` | `40–120 clicks` (`50–1250 µm`) | `275 µm = 1.1.0 (55)`, `500 µm = 1.4.0 (70)`, `605 µm = 1.5.2 (77)`, `650 µm = 1.6.0 (80)` |
| `comandante-c40` | Comandante C40 MK4 | `N clicks` (`30 µm/click`) | `clicks = round(µm / 30)`; `µm = clicks * 30` | `5–45 clicks` (`150–1350 µm`) | `275 µm = 9 clicks`, `500 µm = 17 clicks`, `650 µm = 22 clicks` |
| `1zpresso-k-ultra` | 1Zpresso K-Ultra | `major.sub` (`100 clicks/rot`, `12 µm/step` + offset `12`) | `clicks = round(µm / 12) + 12`; `µm = (clicks - 12) * 12` | `2.0–9.9` (`96–1044 µm`) | `275 µm = 3.5`, `500 µm = 5.4`, `650 µm = 6.6` |
| `niche-zero` | Niche Zero | `N` stepless dial (`15 µm/unit`) | `dial = round(µm / 15) - 2`; `µm = (dial + 2) * 15` | `5–50` (`105–780 µm`) | `275 µm = 16`, `500 µm = 31`, `650 µm = 41` |
| `generic-microns` | Generic (µm only) | `N µm` | Identity (`±15 µm` step) | `150–1200 µm` | Direct micron display |

Grinder bounds and switching rules:
- Switching `grinder_id` in Settings never mutates or clamps the persisted `grind_microns` value on any recipe, so switching back preserves the exact prior micron target.
- When a recipe's `grind_microns` exceeds the active grinder's dial range (for example `900 µm` on `niche-zero` max `780 µm`), the dial display clamps to the grinder's min/max with a subtle `At grinder limit` label while keeping the raw `µm` subtitle visible.
- The Grind Adjuster slider clamps strictly to the intersection of the method safe bounds and the active grinder bounds.

### 5.3 Espresso Calculator (`espressoCalculator.ts`)
- Shot Size presets: `Single` (`9g`), `Double` (`18g`), `Quad` (`36g`).
- Style chips:
  - `Ristretto`: ratio `1:1.5`, standard window `25–32s`.
  - `Normale`: ratio `1:2.0`, standard window `25–32s`.
  - `Lungo`: ratio `1:3.0`, standard window `25–32s`.
  - `Turbo`: ratio `1:2.5`, coarser grind `350 µm` (`1.2.0` on C5 ESP), `pre_infusion_s: 0`, target window `15–22s` (high-uniformity protocol from Cameron et al., *Matter* 2020).
- Switching rules:
  - Selecting `Ristretto`, `Normale`, or `Lungo` updates `ratio` without overwriting manual grind, temp, or pre-infusion tweaks — except when leaving `Turbo` or a `Turbo`-derived `custom` state (`style === 'turbo' || (style === 'custom' && target_time_max_s <= 22)`), where `target_time_min_s/max_s` restores to `25–32s`, `grind_microns` restores to `275 µm`, and `pre_infusion_s` restores to `6s`.
  - Selecting `Turbo` sets `ratio: 2.5`, `grind_microns: 350`, `pre_infusion_s: 0`, and `target_time_min_s/max_s: 15–22s`.
  - Manually editing `ratio` sets `style = 'custom'`.
- Output values:
  - `target_yield_g = Math.round(dose_g * ratio * 10) / 10` (displayed clean without trailing `.0`).
  - `avg_flow_gps = target_yield_g / Math.max(1, midTargetTime - pre_infusion_s)` where `midTargetTime = (target_time_min_s + target_time_max_s) / 2`.
- Default: Double `18g`, Normale `1:2.0` -> `36g` yield, `93°C`, `275 µm` (`1.1.0` on C5 ESP), Pre-infusion `6s`, Target time `25–32s`.

### 5.4 Basic Drink Mixing Calculator (`drinkCalculator.ts`)

Base ratios (relative to espresso yield in `g`, assuming `1g ≈ 1ml` for water/milk):

| Drink | Modes | Allowed Sizes / Shots | Default Formula per Shot (`18g` espresso yield) | Layer Order |
| :--- | :--- | :--- | :--- | :--- |
| Americano | Hot / Iced | `8 / 12 / 16 oz`; `1 / 2 / 4 shots` | Water `1:4.5` (`81g`, editable `1:4–1:5`). Iced adds ice (`60g / 100g / 140g` for `1 / 2 / 4` shots, rounded to `5g`). | Hot: Hot Water -> Espresso (preserves crema). Iced: Ice -> Cold Water -> Espresso. |
| Cafe Latte | Hot / Iced | `8 / 12 / 16 oz`; `1 / 2 / 4 shots` | Milk `1:3.3` (`59g`). Iced adds ice (`60g / 100g / 140g`). | Hot: Espresso -> Steamed Milk (thin microfoam). Iced: Ice -> Cold Milk (thermal buffer) -> Espresso. |
| Cappuccino | Hot | `8 oz` max; `1 / 2 shots` | `1:1:1` espresso : steamed milk : microfoam (`18g` steamed milk + `18g` foam; foam counted at `1g ≈ 1ml` liquid equivalent toward cup fill). | Espresso -> Steamed Milk -> Thick Foam Cap. |
| Flat White | Hot | `8 oz` max; `1 / 2 shots` | Milk `1:2.2` (`40g` velvety microfoam). | Espresso -> Velvety Microfoam. |
| Cortado | Hot | `8 oz` max; `1 / 2 shots` | Milk `1:1` (`18g` warm milk). | Espresso -> Equal Warm Milk. |
| Iced Shaken Espresso | Iced | `8 / 12 / 16 oz`; `1 / 2 / 4 shots` | Per double shot (`36g`): `12g` syrup (`6g`/shot), `45g` milk splash (`1:1.25` milk top), plus shaker ice scaled gently (`60g / 100g / 140g` for `1 / 2 / 4` shots). | Espresso + Syrup + Ice (Shake 15s) -> Top with Milk. |

Locking rules:
- Shot Count lock (`lock_mode === 'shots'`): sets espresso yield to `shot_count * 18g` (`18g`, `36g`, or `72g`, limited to allowed shot counts per drink). Computes water, milk, foam, syrup, and ice from ratio. Ice counts toward total drink volume when recommending cup size against the `85%` comfortable fill thresholds (`<=204ml -> Fits 8 oz`, `<=302ml -> Fits 12 oz`, `<=402ml -> Fits 16 oz`, `>402ml -> 20 oz+ / Split into 2 cups`).
- Cup Size lock (`lock_mode === 'cup'`): only allowed cup sizes render per drink. Cup capacities are `8 oz = 240ml`, `12 oz = 355ml`, `16 oz = 473ml`, with target fill at `85%` (`204ml`, `302ml`, `402ml`).
  - For full-cup drinks (`Americano`, `Cafe Latte`, `Iced Shaken Espresso`): ice stays anchored to the matching shot tier (`60g / 100g / 140g`), and the remaining volume up to `85%` target fill scales espresso and all liquid ingredients proportionally to keep the drink's ratio exact (liquids rounded to `1g`).
  - For classic small-format drinks (`Cortado`, `Cappuccino`, `Flat White`): espresso stays capped at `1–2` traditional shots (`18g / 36g`) inside an `8 oz` cup rather than inflating espresso to hit `204ml`; the live SVG glass visualizer shows the honest partial fill level inside the `8 oz` glass (e.g., double Cortado `72ml` ≈ `30%`, double Cappuccino `108ml` ≈ `45%`, double Flat White `115ml` ≈ `48%`).
- `ratio_override` bounds (editable via Drink Troubleshoot for all drinks, and directly via chip on Americano): Americano `1:4.0–5.0` (step `0.5`), Cafe Latte `1:2.3–4.3` (step `0.5`), Flat White `1:1.2–3.2` (step `0.5`), Cappuccino `1:1.4–2.6` total milk split evenly steamed/foam (step `0.3`), Cortado `1:0.7–1.6` (step `0.3`), Iced Shaken Espresso `1:0.75–2.25` milk top (step `0.5`).
- Primary units are `g` / `ml` for digital scale use, paired with the `oz` cup label.

## 6. Live Brew Mode, Espresso Timer, and Drink Build Guide

### 6.1 Pour-Over Brew Mode (`/brew/hot-v60/timer` and `/brew/japanese-iced-v60/timer`)
- Always renders in high-contrast Dark Brew Mode regardless of global Light/Dark theme.
- Pre-start state shows:
  - Total dose, hot water, grinder setting, water temperature.
  - Critical prep banner for Japanese Iced V60:
    - `Ice First`: "Add {serverIce_g}g ice to server before placing the dripper."
    - `Ice Last`: "Rinse filter over sink or bowl. Keep server empty and cool."
- Running state shows:
  - Top bar: Close (`X`), Step counter (`Pour 2 of 4`), Sound toggle icon.
  - Large tabular clock (`MM:SS`) and current step window (`0:45 – 1:15`).
  - Dominant scale target readout: `+{stepDelta}g` this step and `Total: {cumTarget}g`.
  - Step instruction note and progress bar with countdown (`Next pour in 12s`).
  - Bottom controls: `Pause / Resume`, `Restart` (prompts inline confirm if elapsed `>10s`), and during Drawdown (or after final pour ends) a prominent `Finish Brew` button.
- Audio/Haptic timing:
  - 3 seconds before each next pour window: play soft warning chime + optional `40ms` haptic pulse.
  - At each step start boundary: play distinct higher-pitch start chime + optional `40ms` haptic pulse.
  - Never repeat a cue twice for the same boundary across Pause/Resume or re-renders.
- Completion / Post-Brew Summary:
  - Saves `last_recorded_time_s` into the method's `meta`.
  - Displays actual vs grind-shifted expected drawdown window (with baseline template window as subtle reference) and status badge (`Fast`, `In Window`, or `Slow`).
  - For Japanese Iced V60 with `ice_last`, displays the Flash Chill reminder card (`+{serverIce_g}g ice & swirl 20s` + optional serving glass ice note).
  - Primary actions: `Troubleshoot` and `Done` (plus `Brew Again`).

### 6.2 Espresso Brew Mode (`/brew/espresso/timer`)
- Always renders in high-contrast Dark Brew Mode.
- Displays Target Yield (`36g`), Target Window (`25–32s`), Dose (`18g`), and Grinder setting.
- If `pre_infusion_s > 0`, highlights a `Pre-Infusion` phase during `0.0s – {pre_infusion_s}.0s`, then switches to `Pulling Shot`.
- Displays live elapsed stopwatch (`00.0s`) and horizontal zone bar marking Under (`<min`), Sweet Spot (`min–max`), and Over (`>max`).
- Audio chime optional at target window start and target window end.
- Oversized thumb-zone `Stop Shot` button records `last_recorded_time_s` and opens Shot Summary (`Fast`, `In Window`, or `Slow` badge + `Troubleshoot` + `Pull Again`).

### 6.3 Drink Build Guide (`/mix/:drinkId`)
- Clean interactive checklist right on the Drink Mixing card (or dedicated `/mix/:drinkId/build` sheet):
  - Ordered layer cards showing step number, ingredient name, `+{amount}g/ml`, running cumulative scale total (excluding shaker/glass transfers noted explicitly), and technique tip (e.g., "Cold milk acts as a thermal buffer before pouring hot espresso").
  - Tap any card to check it off with subtle completion state.
  - `Reset Steps` button clears checkmarks.

## 7. Method-Aware Troubleshoot System (`src/engine/troubleshootEngine.ts`)

Troubleshoot opens as a fast bottom sheet from both the Recipe Cheatsheet and the Post-Brew Summary.

### Rules
- If `meta.last_recorded_time_s` is present and falls outside the expected window (for filter methods, the **grind-shifted expected drawdown window** from Section 5.1; for espresso, the recipe's `target_time_min_s–max_s`), visually highlight the matching flow symptom at the top (`Detected: Slow drawdown` or `Detected: Fast shot`) so expected grind-shift timings are never falsely flagged.
- Every symptom card offers 2 to 3 distinct **single-variable** fix buttons. Tapping one button:
  1. Saves an in-memory Undo snapshot of the previous recipe and `dial_in_note`.
  2. Applies the exact single-variable delta, clamped to safe bounds, syncing microns and grinder clicks automatically.
  3. Writes a short `dial_in_note` (e.g., `"Too sour -> Grind -3 clicks (1.5.2)"`).
  4. Closes the sheet and displays a 5-second toast with an `Undo` action.
- If a fix would hit a bound (already at minimum temp/grind/ratio), disable that specific button or show `"At limit"`.
- Grind step normalization across grinders: Troubleshoot defines canonical micron targets (`±45 µm` for standard filter adjustments, `±30 µm` for filter strength or espresso sour/bitter adjustments, `±15 µm` for espresso channeling). For click-based grinders, convert the micron target to the nearest whole native click (`Math.max(1, Math.round(absMicrons / grinder.micronsPerClick))`) and update microns via `stepSettingByClicks`. Example: `-45 µm` becomes `-3 clicks` on Timemore C5 ESP / Niche Zero, `-2 clicks` on Comandante C40, `-4 clicks` on 1Zpresso K-Ultra, and `-45 µm` on `generic-microns`. Button labels and `dial_in_note` display the exact native unit (`clicks` or `µm`).
- Science rationale disclosure: each symptom card carries a concise single-sentence `science_note` + author/year citation revealed behind a compact `"Why?"` toggle button, keeping morning dial-in scanning fast while grounding every adjustment in peer-reviewed evidence.

### Symptom-to-Fix Tables

#### Hot V60
| Symptom | Diagnosis | Single-Variable Fix Options | `science_note` |
| :--- | :--- | :--- | :--- |
| Too Sour / Acidic | Under-extracted | `Grind -45 µm` (finer) / `Temp +2°C` / `Ratio +0.5` (more water) | Low extraction yield leaves sour acids dominant; finer grinds or warmer water accelerate dissolution (Cotter et al., 2023; Batali et al., 2020). |
| Too Bitter / Astringent | Over-extracted | `Grind +45 µm` (coarser) / `Temp -2°C` / `Ratio -0.5` (less water) | High extraction yield pulls bitter, astringent compounds; coarser grinds or cooler water slow extraction (Cotter et al., 2023; Batali et al., 2020). |
| Too Watery / Weak | Low strength | `Ratio -1.0` (tighter) / `Grind -30 µm` | Lower TDS reads watery; tightening the brew ratio raises strength directly without over-extracting (Cotter et al., 2023). |
| Too Strong / Heavy | High strength | `Ratio +1.0` (more open) / `Grind +30 µm` | Higher TDS increases perceived intensity; opening the ratio dilutes cleanly (Cotter et al., 2023). |
| Drawdown Too Slow (Stalled) | Fines clogging filter | `Grind +45 µm` / `Pour count -1` (if >3) | Percolation drives fine particles down onto the paper filter wall, lowering permeability (Moroney et al., 2015). |
| Drawdown Too Fast | Channeling / too coarse | `Grind -45 µm` / `Pour count +1` (if <5) | Overly coarse beds or rapid single pours let water bypass intra-grain diffusion (Moroney et al., 2015; Wang & Lim, 2014). |

#### Japanese Iced V60
| Symptom | Diagnosis | Single-Variable Fix Options | `science_note` |
| :--- | :--- | :--- | :--- |
| Too Sour / Acidic | Under-extracted | `Grind -45 µm` / `Temp +2°C` / `Hot water +3%` | More hot water over the bed raises extraction yield before dilution (Cotter et al., 2023; Batali et al., 2020). |
| Too Bitter / Astringent | Over-extracted | `Grind +45 µm` / `Temp -2°C` | Coarsening or cooling slightly trims late bitter extraction (Batali et al., 2020). |
| Too Watery / Diluted | Low strength / excess melt | `Ratio -1.0` / `Switch to Ice Last` (if `ice_first`) / `Grind -30 µm` | Flash-chilling after drawdown avoids premature ice melt and retains aromatics (Thermal quenching physics). |
| Too Strong / Heavy | High strength | `Ratio +1.0` / `Hot water -3%` (more ice) | Shifting slightly more water to ice lowers final TDS while keeping the concentrate crisp (Cotter et al., 2023). |
| Drawdown Too Slow (Stalled) | Fines clogging filter | `Grind +45 µm` / `Pour count -1` (if >3) | Migrating fines restrict conical filter flow; coarser grinds and fewer agitation pulses restore flow (Moroney et al., 2015). |
| Drawdown Too Fast | Too coarse / channeling | `Grind -45 µm` / `Pour count +1` (if <5) | Splitting water across more pours slows percolation and lengthens contact time (Moroney et al., 2015). |

#### Espresso
| Symptom | Diagnosis | Single-Variable Fix Options | `science_note` |
| :--- | :--- | :--- | :--- |
| Sour / Fast Shot | Under-extracted | `Grind -30 µm` / `Ratio +0.2` (longer pull) / `Temp +1°C` | Fast flow limits soluble dissolution; finer grind or higher yield raises extraction (Cotter et al., 2023; Cameron et al., 2020). |
| Bitter / Slow Shot | Over-extracted | `Grind +30 µm` / `Ratio -0.2` (shorter pull) / `Temp -1°C` | Long contact or tight yield-to-resistance over-extracts harsh notes; coarser grind speeds flow (Cameron et al., 2020). |
| Sour + Bitter / Channeling | Inhomogeneous puck flow | `Grind +30 µm` (coarser for uniform flow) / `Dose -1.0g` / `Pre-infusion +2s` | Grinding past the resistance peak induces channeling, yielding bitter channels beside sour dry pockets (Cameron et al., *Matter* 2020). |
| Too Thin / Watery | High yield or low body | `Ratio -0.3` / `Dose +0.5g` | Tightening yield ratio increases dissolved solids concentration (Cotter et al., 2023). |
| Too Harsh / Intense | High concentration | `Ratio +0.3` / `Temp -1°C` | Slightly longer ratio lowers TDS intensity and softens heavy texture (Cotter et al., 2023). |
| Uneven First Drips | Dry puck resistance / CO₂ | `Pre-infusion +2s` / `Grind +15 µm` | Gentle pre-wetting clears CO₂ pockets before full bar pressure (Smrke et al., 2018; Cameron et al., 2020). |

#### Drink Mixing (Ratio Overrides + Physics Guidance)
- `Too Strong / Coffee-Forward`: `Diluent ratio +step` (updates `ratio_override` per drink bounds in Section 5.4 — actually raises water/milk proportion and lowers beverage TDS) / `Advice: split extra liquid into a larger glass if near 85% fill`. (`science_note`: Raising diluent ratio lowers beverage TDS without changing espresso extraction; Cotter et al., 2023.)
- `Too Milky / Watery`: `Diluent ratio -step` (updates `ratio_override` per drink bounds in Section 5.4 — raises beverage TDS) / `Raise shot count` (informational option if user wants more total volume too). (`science_note`: Lowering diluent ratio raises perceived body and coffee strength; Cotter et al., 2023.)
- `Iced Drink Tastes Diluted`: Advice card suggesting larger ice cubes, pre-chilling glass, or pouring espresso over cold milk/water rather than directly onto ice. (`science_note`: Pouring hot espresso directly onto ice increases instant melt volume and heat-loss aromatic flash-off.)

## 8. Navigation, Layout, and Visual Design System

### 8.1 Routes and Navigation Chrome
- `/` — `Brew` tab home screen: quick scannable cards for Hot V60, Japanese Iced V60, and Espresso showing current saved dose, ratio, temp, grinder setting, and brief dial-in note indicator.
- `/brew/:methodId` — Recipe Cheatsheet for Hot V60, Japanese Iced V60, or Espresso.
- `/brew/:methodId/timer` — High-contrast Dark Brew Mode (hides bottom nav).
- `/mix` — `Mix` tab listing the 6 espresso drinks with mode pill (`Hot`, `Iced`, or `Hot/Iced`).
- `/mix/:drinkId` — Drink recipe card with Reset button, optional dial-in note pill, Hot/Iced toggle, Cup/Shot lock selector, editable Americano water ratio chip (`1:4.0–1:5.0`), interactive Build checklist, and sticky `Troubleshoot` button wired to the same bottom sheet and 5-second Undo toast used by brew methods.
- Top header (on `/` and `/mix`): Dialed wordmark + compact Settings pill showing active grinder short name and temp unit (e.g., `C5 ESP · °C`). Tapping opens the Settings bottom sheet (Grinder selector, `°C / °F`, Theme `System / Light / Dark`, Sound toggle, Haptics toggle, and `"Science & Sources"` modal trigger).
- Bottom navigation bar (on `/` and `/mix` only): floating frosted glass pill switching `Brew` and `Mix` with a shared `layoutId` glossy indicator.

### 8.2 Cheatsheet Ergonomics (`390x844` One-Screen Fit)
1. Compact header: Back chevron, method name, Reset button (confirming if customized).
2. Optional single-line dial-in note pill (shown when a Troubleshoot note exists, editable or clearable).
3. 2x2 Parameter Tile grid: `Dose`, `Ratio`, `Temp`, `Grind` (each showing custom icon, value, unit, and micron subtitle under grinder click).
4. Compact method control strip:
   - Hot V60: `3p / 4p / 5p` segmented control + `Pretty` toggle.
   - Japanese Iced V60: `3p / 4p / 5p` + `Pretty` + `Ice First / Ice Last` toggle + `Hot/Ice %` chip opening the Ice Split sheet (`hot_water_pct` slider + `serving_ice_g` stepper).
   - Espresso: `Single / Double / Quad` + `Ristretto / Normale / Lungo / Turbo` + `Pre-Inf` chip.
5. Compact pour schedule table (with mini pour-technique SVG icon per row, or Espresso Yield/Flow summary card) with tabular monospace alignment and subtle grind-drawdown hint pill when shifted.
6. Sticky bottom bar: `Troubleshoot` (secondary) + `Start Brew` (primary amber).

Tapping any parameter tile opens a thumb-zone bottom Adjuster Sheet with `48px` `− / +` steppers, quick-preset chips, a smooth range slider, and live updates reflected behind the sheet immediately.

### 8.3 Visual Tokens: Liquid Glass Coffee Instrument
Disciplined **Liquid Glass** system tailored to coffee craft (no generic blue-purple AI gradients, no flat translucent boxes, no nested blur-over-blur):

- **Atmospheric Warm Coffee Backdrop** (gives `backdrop-filter` real warm tonal depth to frost):
  - Light Theme: warm porcelain cream (`#F4EFE8`) layered with subtle warm crema/amber/oat ambient pools (`#EEDBC6`, `#F7E3CC`, `#E5D2BC`).
  - Dark Theme: deep espresso obsidian (`#0F0D0B`) layered with muted amber and roasted-mahogany ambient pools (`rgba(196,112,42,0.18)`, `rgba(92,54,28,0.22)`).
  - High-Contrast Dark Brew Mode: pitch espresso-black (`#080706`) with a single restrained warm amber radial halo behind ONLY the active timer bezel to minimize scale-side glare.
- **Four-Ingredient Liquid Glass Material Tiers:**
  - **Glass Card (Light Frost):** `backdrop-filter: blur(16px) saturate(160%)` (+ `-webkit-backdrop-filter`), masked `::before` `1px` lit top-left specular rim highlight (`135deg`), layered ambient drop shadow + crisp `inset` top highlight and bottom shade, and faint inline SVG `feTurbulence` anti-banding grain (`::after`, `opacity: 0.04`).
  - **Glass Sheet & Floating Chrome (Heavy Frost):** `backdrop-filter: blur(24px) saturate(175%)`, used on Adjuster, Ice Split, Troubleshoot, Settings, and `"Science & Sources"` sheets, plus the floating `Brew / Mix` bottom nav pill.
  - **Single-Element Liquid Glass Refraction Accent:** One inline SVG `feTurbulence` + `feDisplacementMap` filter (`scale: 10–14`, slow `18s` cycle) applied strictly to ONE flagship element per screen (active Brew Mode timer bezel or Home featured card rim) — never on a grid of cards and never nested over another blurred layer.
- **Typography:** geometric sans UI (`Inter`, system sans fallback) paired with tabular monospace (`JetBrains Mono`, `ui-monospace`, `font-variant-numeric: tabular-nums`) on all weights, ratios, times, temperatures, and grinder settings. Fonts must degrade cleanly to system fonts offline without delaying render.

| Token | Light Theme | Dark Theme | Dark Brew Mode |
| :--- | :--- | :--- | :--- |
| Canvas Base | `#F4EFE8` | `#0F0D0B` | `#080706` |
| Glass Card Fill | `rgba(255,252,248,0.64)` | `rgba(28,24,21,0.58)` | `rgba(20,18,16,0.72)` |
| Glass Sheet Fill | `rgba(255,252,248,0.82)` | `rgba(24,21,18,0.80)` | `rgba(18,16,14,0.90)` |
| Specular Rim Highlight | `rgba(255,255,255,0.72)` | `rgba(255,244,232,0.22)` | `rgba(255,244,232,0.18)` |
| Solid Fallback Fill | `#FFFFFF` | `#1C1A18` | `#141210` |
| Primary Ink | `#1A1816` | `#F4F1EC` | `#FFFFFF` |
| Secondary Ink | `#5C544B` | `#B2AAA0` | `#C0B8AE` |
| Accent (Crema Amber) | `#B85D14` | `#E58E3C` | `#F59E0B` |
| Accent Soft BG | `rgba(184,93,20,0.12)` | `rgba(229,142,60,0.16)` | `rgba(245,158,11,0.16)` |

- **Mandatory Fallbacks & Accessibility:**
  - `@media (prefers-reduced-transparency: reduce)`: switches glass cards and sheets to solid opaque fills (`#FFFFFF` / `#1C1A18` / `#141210`), drops `backdrop-filter` and grain.
  - `@supports not (backdrop-filter: blur(1px))`: applies opaque-tinted fills (`rgba(255,252,248,0.92)` light / `rgba(24,21,19,0.92)` dark).
  - High-opacity glass fills guarantee `>=4.5:1` WCAG AA contrast for body text even over the brightest amber backdrop region; Dark Brew Mode `#F59E0B` and `#FFFFFF` on `#080706` exceed `9:1` AAA readability.

### 8.4 Bespoke Coffee-Craft Icons, Visualizers, and 60fps Animations
Every icon and animation aids instant comprehension (zero emoji in UI chrome, zero generic AI sparkle/robot icons).

- **Custom Technical SVG Icon Set (`src/components/icons/`, uniform `1.75px` stroke):**
  - Method icons: V60 Cone Dripper with aroma wave (`Hot V60`), V60 Cone over Ice Cubes (`Japanese Iced V60`), Double-Spout Portafilter (`Espresso`), Layered Tall Glass (`Mix`).
  - Parameter icons: Coffee Bean / Mass (`Dose`), Balance Ratio (`Ratio`), Thermometer (`Temp`), Grinder Burr Dial (`Grind`), Ice Cube (`Ice Mode`), Water Drop (`Pours`), Research Flask (`Science`).
- **Animated Pour Technique Visualizers (Cheatsheet & Live Brew Mode):**
  - Compact vector step diagrams synced to the active step: `Bloom` (wetting ring + subtle CO₂ degas bubbles), `Spiral Pour` (center-out spiral stroke), `Concentric Circles` (calm expanding rings), `Center Pour` (focused center stream), `Swirl` (rotational dual arrows), `Flash Chill` (ice cubes settling into concentrate).
- **Live Proportional Layered Drink Visualizer (`/mix/:drinkId`):**
  - Interactive glass SVG rendering proportional layers (`ice`, `cold milk`, `steamed milk`, `espresso`, `microfoam`, `syrup`) scaled live to computed `g/ml` amounts. Switching Hot/Iced, cup size, shot count, or checking off Build Mode layers animates layers smoothly with compositor-only `transform: scaleY` + `opacity` (origin bottom).
- **60fps Micro-Interactions (`motion/react` + CSS Compositor-Only `transform` / `opacity`):**
  - Never animate `width`, `height`, `top`, `left`, `box-shadow`, or `backdrop-filter` blur radius per frame.
  - Shared `layoutId` glossy liquid pill sliding across `Brew / Mix`, `3p / 4p / 5p`, `Ice First / Ice Last`, `Single / Double / Quad`, `Ristretto / Normale / Lungo / Turbo`, and `Shots / Cup` toggles (`spring: stiffness 420, damping 32`).
  - Instant tactile press feedback (`whileTap={{ scale: 0.96 }}`) on tiles, cards, and primary actions (`100–250ms` band; ease-out enter, faster ease-in exit).
  - Live Brew Mode circular SVG progress ring + rising liquid target indicator + 3-second pre-pour specular pulse synced to the Web Audio chime.
  - Espresso Brew Mode smooth animated extraction zone indicator (`Under | Sweet Spot | Over`).
  - Subtle `120ms` number update pulse on recalculated totals so `<50ms` live math feels alive without layout shift.
  - `AnimatePresence` spring bottom sheets and `mode="popLayout"` Undo toast.
- **3-Tier Accessible Motion (`prefers-reduced-motion: reduce`):**
  - Tier 1 (Remove): SVG liquid refraction filter churn, ambient backdrop drift, decorative pour path loops, large sheet slide translations.
  - Tier 2 (Soften `<=150ms`): sheet open/close, tab switches, and toast entrances become short opacity cross-fades.
  - Tier 3 (Preserve): essential Brew Timer ring progress, Espresso zone bar position, focus rings, and tap color feedback.

## 9. Verification and Testing Strategy

- **Unit Tests (Vitest)**:
  - Hot V60 & Japanese Iced V60 math across `3`, `4`, `5` pours, `ice_first` vs `ice_last`, custom `hot_water_pct` splits, and serving glass ice exclusion.
  - Pretty Numbers rounding invariants across edge doses (`10g`, `15.5g`, `17g`, `20g`, `30g`, `60g`): strict monotonicity, delta sum === final total, `±2%` bound whenever snapped to `5g`.
  - Round-trip calibration and clamping tests for all 5 grinder presets (verifying exact anchors like Timemore C5 ESP `650 µm <-> 1.6.0 (80)` and `605 µm <-> 1.5.2 (77)`).
  - Espresso presets (`Single/Double/Quad`), style chips (`Ristretto/Normale/Lungo/Turbo`), `Turbo` enter/exit target window & grind restoration rules, yield and avg flow rate math.
  - All 6 drinks under both `shots` and `cup` locking across Hot and Iced modes.
  - Troubleshoot engine single-variable isolation, safe bound clamping, `science_note` + citation presence on every symptom card, `dial_in_note` formatting, and Undo restoration.
- **UI & Build Verification**:
  - `npm run build` (TypeScript check + Vite production build + Workbox service worker manifest check).
  - Live local browser checks via Playwright across mobile (`390x844`, `360x800`) and desktop (`1280x800`) viewports verifying no horizontal overflow, one-screen cheatsheet fit, live recalculation, Light/Dark/Brew Mode Liquid Glass rendering over warm ambient backdrops, `prefers-reduced-motion: reduce`, `prefers-reduced-transparency: reduce`, SVG icon/visualizer legibility, Adjuster sheets, Brew timers, and Troubleshoot `"Why?"` + Undo toast.

## 10. Explicitly Left to the Builder
- Exact SVG path coordinates for the defined custom icon and visualizer vocabulary, plus app manifest icon geometry (coffee-scale/dripper instrument motif).
- Micro-transition easing curves and spring tuning within the `100–250ms` band.
- Exact Tailwind CSS utility composition and file decomposition inside `src/components/`.
- Exact Web Audio oscillator frequencies, waveforms, and envelope timings (kept as subtle warm chimes).
- Internal unit test fixture layout.

## 11. Design Calls Made (Builder Check)
1. **Non-destructive grinder switching & slider clamping:** Switching `grinder_id` never overwrites saved `grind_microns`. Dial display clamps to grinder hardware bounds with an `At grinder limit` cue; the Grind Adjuster slider clamps to the intersection of method bounds and active grinder bounds.
2. **Micron-normalized Troubleshoot grind deltas:** Canonical micron deltas (`±45 µm`, `±30 µm`, `±15 µm`) convert to the nearest whole native click per grinder (minimum `1 click`) so coarser-stepped grinders like Comandante C40 (`30 µm/click`) do not overshoot espresso ranges. `generic-microns` displays `µm` deltas directly.
3. **Full Troubleshoot & Reset parity on `/mix/:drinkId`:** Includes `Reset`, optional `dial_in_note` pill, direct Americano water ratio chip (`1:4.0–1:5.0`), and the `Troubleshoot` bottom sheet with 5-second Undo toast.
4. **Cup Lock drink caps & ice inclusion (confirmed):** Cortado, Cappuccino, and Flat White cap at `8 oz` / `1–2 shots` with honest partial-fill rendering in the SVG glass visualizer rather than inflating espresso beyond 2 shots; Americano, Cafe Latte, and Iced Shaken Espresso support `8 / 12 / 16 oz` / `1 / 2 / 4 shots` with ice anchored to shot tier (`60 / 100 / 140g`) inside the `85%` fill.
5. **Shot Lock overflow label:** Volumes above `402ml` display `20 oz+ / Split into 2 cups`.
6. **True TDS Drink Mixing Troubleshoot:** Every drink supports bounded `ratio_override` adjustments so `Too Strong` / `Too Milky` genuinely change coffee-to-liquid ratio and TDS instead of only scaling identical ratios.
7. **Turbo-derived `custom` exit rule:** Leaving `Turbo` or any `custom` state with `target_time_max_s <= 22` restores `25–32s`, `275 µm`, and `6s` pre-infusion when selecting `Ristretto`, `Normale`, or `Lungo`.
8. **Grind-shifted drawdown evaluation:** Post-brew badges and Troubleshoot `Detected:` highlighting compare against the grind-shifted expected drawdown window so intended grind adjustments are not falsely flagged as slow or fast.
