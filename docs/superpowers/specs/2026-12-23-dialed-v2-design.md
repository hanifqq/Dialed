# Dialed v2.0 Design Document

Date: 2026-12-23
Status: Approved
Base App: Dialed v1.0 (`main` at `cca5aac`)

## 1. Intent, Scope, and Constraints

Dialed v2.0 upgrades the live v1.0 app across four cohesive pillars requested by home brewers and Indonesian specialty coffee drinkers:

1. **Roast Date, ZHAW Degassing, and Verbatim 2016 SCA Flavor Wheel:** Per-method Bean profiles (optional name, roast level, local roast date, bag target notes) with one-tap sync across brew methods, resting-day status badges and optional one-tap physics nudges, dynamic filter bloom duration shifting, and an interactive 9-segment SVG SCA/WCR Flavor Wheel for both Bag Target Notes and Post-Brew Cup Tasting bridged straight into Troubleshoot.
2. **Manually Adjustable and Scalable Mix Menu:** Espresso weight (`g`), Milk/Water Ratio (`1:X`), Ice (`g`), and Syrup (`g`) become tappable adjustable tiles on every drink, paired with a one-tap `"Use My Espresso Yield"` shortcut and two scaling modes: **Ratio-Locked** and **Fit to Cup** (which keeps your actual espresso grams fixed, such as `36g` inside an `8 oz` Hot Cafe Latte, and shows the resulting ratio).
3. **Verified Barista Presets and Custom Preset Saving:** Built-in champion recipes with exact verified pour schedules and timings (`Tetsu Kasuya 4:6`, `James Hoffmann 1-Cup V60`, `James Hoffmann Iced V60`, `Lance Hedrick 1-2-1`, plus Espresso styles) that scale dynamically to any Dose or Ratio, alongside **Save Custom Preset** so users can save their own Mikael Jasin, Muhammad Aga, or local roastery recipes without guessed attributions.
4. **Full Bahasa Indonesia (`id`) and English (`en`) Localization:** Natural Indonesian specialty-barista register (retaining universal terms like `V60`, `Espresso`, `Bloom`, `Pour`, `Drawdown`, `Pre-infusion`, `Swirl`, `Ratio`, `Turbo`, `Ristretto`, `Normale`, `Lungo`, `Ice First`, `Ice Last`), first-launch browser locale detection, Settings `EN / ID` toggle, and bilingual SCA Flavor Wheel search.

### Preserved v1 Constraints
- Time to First Brew `<15s`; zero extra bottom navigation tabs (`Brew / Mix` stays intact).
- `<50ms` pure synchronous recalculation.
- Hot V60 cheatsheet (with compact Preset + Bean metadata row) fits cleanly on one `390x844` screen above `Start Brew`; zero horizontal overflow at `360px+`.
- Crisp Liquid Glass with internal sheen (`cca5aac`) — zero wavy outer borders or text, zero nested `backdrop-filter`.
- Offline-first PWA (`vite-plugin-pwa` Workbox precache), zero external CDN/font dependencies, backwards compatible with existing `dialed:v1` storage.
- Dark Brew Mode theme isolation on timer screens and overlays (`TroubleshootSheet`, `UndoToast`, `ScaFlavorWheelSheet`).

### Non-Goals
- Multi-bag Bean Library tab or roaster inventory archive.
- Persistent brew history logs across dates.
- Accounts, cloud sync, or external API dependencies.
- Breaking `dialed:v1` storage with a destructive migration reset.

## 2. Architecture Approaches Considered

### Approach 1 (Selected): Typed Zero-Dependency EN/ID i18n + Pure Engine Modules + Backwards-Compatible `dialed:v1`
- Zero-dependency `src/i18n/en.ts` + `src/i18n/id.ts` dictionaries with compile-time missing-key parity and a lightweight `useTranslation()` hook.
- Pure zero-UI engines: `src/engine/beanEngine.ts`, `src/engine/scaFlavorWheel.ts`, `src/engine/presetsEngine.ts`, plus upgraded `filterCalculator.ts` and `drinkCalculator.ts`.
- All new persisted fields are optional on `PersistedStateV1` (`dialed:v1`), so existing saved user recipes keep working without resetting.

### Approach 2 (Rejected): `i18next` Async JSON Bundles + `dialed:v2` Migration
Adds runtime weight, async bundle hydration risk for offline first paint, and migration plumbing for only two offline languages.

### Approach 3 (Rejected): Inline Component Conditionals
Creates unmaintainable `lang === 'id'` ternaries with zero compile-time guarantee against missed English strings.

## 3. Backwards-Compatible Schema Extensions (`src/engine/types.ts` & `src/store/storageAdapter.ts`)

```ts
export type Language = 'en' | 'id';
export type RoastLevel = 'light' | 'medium' | 'dark';
export type BloomDurationS = 35 | 45 | 60;
export type DrinkScaleMode = 'ratio_locked' | 'fit_cup';

export interface BeanProfile {
  name: string;
  roast_date: string | null; // YYYY-MM-DD local calendar date
  roast_level: RoastLevel | null;
  bag_notes: string[]; // max 6 SCA descriptor IDs
}

export interface CustomPourStep {
  labelKey: string;
  start_s: number;
  end_s: number;
  water_pct: number; // sums to 100
  noteKey: string;
  technique: 'bloom' | 'spiral' | 'concentric' | 'center' | 'swirl';
}

export interface CustomPreset {
  id: string;
  method_id: BrewMethodId;
  name: string;
  note?: string;
  recipe: RecipeConfig;
  created_at: number;
}
```

Optional additions on existing interfaces:
- `FilterRecipeConfig`: `preset_id?: string | null;`, `bloom_duration_s?: BloomDurationS;`, `custom_pour_schedule?: CustomPourStep[];`, `base_drawdown_min_s?: number;`, `base_drawdown_max_s?: number;`
- `EspressoRecipeConfig`: `preset_id?: string | null;`
- `DrinkRecipeConfig`: `espresso_g?: number;` (`10–90g`), `scale_mode?: DrinkScaleMode;` (when absent, maps legacy `lock_mode`: `'cup' -> 'fit_cup'`, `'shots' -> 'ratio_locked'`), `ice_g?: number | null;` (`0–200g`), `syrup_g?: number | null;` (`0–40g`).
- `MethodRuntimeMeta`: `bean?: BeanProfile;`, `last_tasted_notes?: string[];` (max 6).
- `UserPreferences`: `language?: Language;` (defaults to browser locale `id` if `navigator.language` starts with `'id'`, else `'en'`).
- `PersistedStateV1`: `custom_presets?: CustomPreset[];` (max 20).

Validation rules in `storageAdapter.ts`:
- Old `dialed:v1` payloads lacking any optional v2 field remain valid untouched.
- When present: `preferences.language` must be `'en' | 'id'`; `bloom_duration_s` must be `35 | 45 | 60`; `bean.roast_date` must be `null` or a real local calendar `YYYY-MM-DD`; `bean.roast_level` must be `'light' | 'medium' | 'dark' | null`; `bean.bag_notes` and `last_tasted_notes` must be string arrays; `drink.espresso_g`, `ice_g`, `syrup_g` must be finite numbers (or `null` for auto ice/syrup); `drink.scale_mode` must be `'ratio_locked' | 'fit_cup'`; `custom_presets` must be an array of valid preset records.

Reset and lifecycle rules:
- `resetMethod(id)` resets brew parameters (clearing `preset_id`, `custom_pour_schedule`, `bloom_duration_s`), `dial_in_note`, `last_recorded_time_s`, and `last_tasted_notes`, while **preserving** `meta.bean` and `custom_presets`.
- `recordBrewTime(id, seconds)` clears `meta.last_tasted_notes` so each finished brew starts with an empty tasting card.
- `applyMethodTroubleshoot` and `applyRoastNudge` preserve `meta.last_tasted_notes` so prior tasting tags stay visible while dialing in.
- `TroubleshootSheet` opened from `RecipeCheatsheetPage` computes `highlightedSymptomId` from persisted `meta.last_tasted_notes` whenever no explicit ID is passed.
- `resetDrink(id)` clears `espresso_g`, `ratio_override`, `ice_g`, `syrup_g`, `scale_mode`, `dial_in_note`, restoring drink defaults.

## 4. Pillar 1: Roast Date, ZHAW Degassing & 2016 SCA Flavor Wheel

### 4.1 Roast Date & Degassing Engine (`src/engine/beanEngine.ts`)
- Local DST-safe day count: `daysOffRoast(roastDate, now)` parses `YYYY-MM-DD` as local midnight and computes `Math.round((todayMs - roastMs) / 86_400_000)`.
- `days < 0` returns `stage: 'future'` with zero nudges.
- Resting curves (Smrke et al., ZHAW 2018; Wang & Lim, 2014; `null` roast level uses `medium`):

| Category | Roast Level | `too_fresh` | `peak` | `mellowing` | `past_peak` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `filter` | `light` | `0–5` | `6–28` | `29–45` | `46+` |
| `filter` | `medium` / unset | `0–3` | `4–21` | `22–45` | `46+` |
| `filter` | `dark` | `0–2` | `3–14` | `15–30` | `31+` |
| `espresso` | `light` | `0–9` | `10–35` | `36–50` | `51+` |
| `espresso` | `medium` / unset | `0–6` | `7–28` | `29–45` | `46+` |
| `espresso` | `dark` | `0–4` | `5–21` | `22–35` | `36+` |

- One-tap physics nudges (single-variable Undo toast + `dial_in_note`, localized via `lang`):
  - Filter `too_fresh`: `"Extend bloom to 60s"` (disabled if already `60`).
  - Filter `past_peak`: `"Tighten ratio -0.5"`, `"Grind finer (-30 µm normalized to native clicks)"`, `"Shorten bloom to 35s"` (disabled if already `35`).
  - Espresso `too_fresh`: `"+2s Pre-infusion"` (clamped to `15s`).
  - Espresso `past_peak`: `"Grind finer (-15 µm normalized to native clicks)"`.
  - `peak`, `mellowing`, `future`: `[]`.
- **Dynamic Bloom Shifting in `filterCalculator.ts`:**
  - Let `defaultBloomEnd = customSchedule ? customSchedule[0].end_s : 45`.
  - If `recipe.bloom_duration_s` is set, `bloomS = recipe.bloom_duration_s` and `bloomShift = bloomS - defaultBloomEnd`. Otherwise `bloomShift = 0` (preserving signature preset blooms such as Lance Hedrick's `120s`!).
  - Shift step `0` `endS` to `defaultBloomEnd + bloomShift`, shift all subsequent step `startS`/`endS`, drawdown min/max, and any inline `M:SS` timestamps in pour notes by `bloomShift`.

### 4.2 Verbatim 2016 SCA / WCR Flavor Wheel (`src/engine/scaFlavorWheel.ts`)
- Complete 9-family hierarchy with bilingual `label` (EN) and `labelId` (ID), exact Tier-2 subcategories, standalone second-ring leaves (`Olive Oil`, `Raw`, `Beany`, `Pipe Tobacco`, `Tobacco`, `Pungent`, `Pepper`, `Vanilla`, `Vanillin`, `Overall Sweet`, `Sweet Aromatics`, `Black Tea`), and Tier-3 WCR descriptors:
  1. `fruity`: Berry (Blackberry, Raspberry, Blueberry, Strawberry), Dried Fruit (Raisin, Prune), Other Fruit (Coconut, Cherry, Pomegranate, Pineapple, Grape, Apple, Peach, Pear), Citrus Fruit (Grapefruit, Orange, Lemon, Lime).
  2. `sour-fermented`: Sour (Sour Aromatics, Acetic Acid, Butyric Acid, Isovaleric Acid, Citric Acid, Malic Acid), Alcohol / Fermented (Winey, Whiskey, Fermented, Overripe).
  3. `green-vegetative`: Olive Oil (leaf), Raw (leaf), Green / Vegetative (Under-ripe, Peapod, Fresh, Dark Green, Vegetative, Hay-like, Herb-like), Beany (leaf).
  4. `other`: Papery / Musty (Stale, Cardboard, Papery, Woody, Moldy/Damp, Musty/Dusty, Musty/Earthy, Animalic, Meaty Brothy, Phenolic), Chemical (Bitter, Salty, Medicinal, Petroleum, Skunky, Rubber).
  5. `roasted`: Pipe Tobacco (leaf), Tobacco (leaf), Burnt (Acrid, Ashy, Smoky, Brown/Roast), Cereal (Grain, Malt).
  6. `spices`: Pungent (leaf), Pepper (leaf), Brown Spice (Anise, Nutmeg, Cinnamon, Clove).
  7. `nutty-cocoa`: Nutty (Peanuts, Hazelnut, Almond), Cocoa (Chocolate, Dark Chocolate).
  8. `sweet`: Brown Sugar (Molasses, Maple Syrup, Caramelized, Honey), Vanilla (leaf), Vanillin (leaf), Overall Sweet (leaf), Sweet Aromatics (leaf).
  9. `floral`: Black Tea (leaf), Floral (Chamomile, Rose, Jasmine).
- Extraction-linked tags (`troubleshootTag?: 'under' | 'over' | 'stale'`):
  - `under`: `sour-aromatics`, `acetic-acid`, `butyric-acid`, `isovaleric-acid`, `citric-acid`, `malic-acid`, `fermented`, `overripe`, `under-ripe`, `peapod`, `fresh`, `dark-green`, `vegetative`, `hay-like`, `herb-like`, `raw`, `beany`.
  - `over`: `burnt`, `acrid`, `ashy`, `smoky`, `brown-roast`, `bitter`, `rubber`, `petroleum`, `medicinal`, `phenolic`.
  - `stale`: `stale`, `cardboard`, `papery`, `woody`, `musty-dusty`.
- `searchScaNotes(query)` matches **both** EN `label` and ID `labelId` (plus subcategory and family names).
- `analyzeTastedScaNotes(noteIds, recipe, bean, lang, now)` returns `channeling` (`under` + `over`, citing Cameron et al. 2020) > `stale` (mentioning `Day N` if roast date set) > `under-extracted` > `over-extracted` > `null`.
- **New Troubleshoot symptoms in `troubleshootEngine.ts` (so every SCA diagnosis maps 1-to-1 with zero contradiction):**
  - `hot-v60-channeling` / `iced-v60-channeling` (**Sour + Bitter / Uneven Extraction**): `Grind +30 µm` (coarser for uniform flow) / `Pour count -1` (gentler agitation) — citing `Cameron et al., Matter 2020; Moroney et al., 2015`. (Distinct from `drawdown-fast`, which still handles overly fast coarse beds with finer grind.)
  - `hot-v60-stale` / `iced-v60-stale` (**Flat / Stale / Past Peak**): `Ratio -0.5` (tighter strength) / `Grind -30 µm` / `Shorten bloom to 35s` (adds `bloom_duration` fix kind) — citing `Smrke et al., ZHAW 2018; Wang & Lim, 2014`.
  - `espresso-stale` (**Flat / Stale / Past Peak**): `Grind -15 µm` / `Ratio -0.2` — citing `Smrke et al., ZHAW 2018; Wang & Lim, 2014`.
  - `channeling` maps to `espresso-channeling` / `hot-v60-channeling` / `iced-v60-channeling`; `stale` maps to `hot-v60-stale` / `iced-v60-stale` / `espresso-stale`; `under-extracted` maps to `*-too-sour` / `espresso-sour-fast`; `over-extracted` maps to `*-too-bitter` / `espresso-bitter-slow`.

## 5. Pillar 2: Manually Adjustable & Scalable Mix Menu (`src/engine/drinkCalculator.ts`)

Every drink supports manual parameter editing and two explicit scaling modes:

### Editable Bounds
- `espresso_g`: `10g` to `90g` (step `1g`, presets `18g`, `30g`, `36g`, `45g`, `54g`, `72g`).
- `ratio_override` (editable on ALL 6 drinks via Ratio tile): `0.5` to `6.0` (step `0.1`, quick presets centered around each drink's default ratio).
- `ice_g` (on iced drinks): `0g` to `200g` (step `5g`, plus `"Auto"` reset to `null`).
- `syrup_g` (on `iced-shaken-espresso`): `0g` to `40g` (step `2g`, plus `"Auto"` reset to `null`).

### Scaling Modes (`scale_mode`)
- **`ratio_locked` (default for existing Shot Lock):**
  - User locks `espresso_g` (initialized from `shot_count * 18`, default `36g`) and `ratio` (`ratio_override ?? defaultRatio`).
  - Milk / water / foam = `Math.round(espresso_g * effectiveRatio)` (Cappuccino splits 50/50 steamed milk and foam).
  - Auto ice (when `ice_g == null` on iced drinks): `<=24g -> 60g`, `<=45g -> 100g`, `>45g -> 140g`.
  - Auto syrup (when `syrup_g == null` on `iced-shaken-espresso`): `Math.round(espresso_g / 3)` (matches `12g` per `36g` double).
  - Recommends cup size against `85%` fill thresholds (`<=204 Fits 8 oz`, `<=302 Fits 12 oz`, `<=402 Fits 16 oz`, `>402 20 oz+ / Split into 2 cups`).
- **`fit_cup` (maps legacy Cup Lock):**
  - User selects target cup (`8 oz = 204ml`, `12 oz = 302ml`, `16 oz = 402ml` comfortable `85%` fill; all 3 sizes available when manually chosen).
  - User's `espresso_g` stays **locked** (for example `36g` inside an `8 oz` Hot Cafe Latte).
  - Liquid milk / water / foam = `Math.max(0, targetFillMl - espresso_g - iceG - syrupG)` (Cappuccino splits 50/50 steamed + foam).
  - Example: `8 oz` Hot Cafe Latte (`204ml` fill) with `36g` espresso -> `168g` steamed milk, displayed effective ratio `1:4.7` and strength cue `Milkier` (`defaultRatio 1:3.3` + `0.4` threshold).
  - Strength cue: `effectiveRatio > defaultRatio + 0.4` -> `Milkier / Lighter`; `< defaultRatio - 0.4` -> `Stronger`; otherwise `Balanced`.
  - If `espresso_g + iceG + syrupG >= targetFillMl`, flags `isOverflow: true` (`Cup too small for this espresso + ice`).
  - **Editing Ratio tile while in `fit_cup` mode:** back-solves `espresso_g` to keep the locked cup full at the chosen ratio (`Math.round((targetFillMl - iceG - syrupG) / (1 + targetRatio))`, clamped `10–90g`), showing a concise subtitle inside the Ratio adjuster (`"Adjusts espresso to keep cup full"`).
  - **Drink Troubleshoot updates (`troubleshootEngine.ts`):**
    - In `ratio_locked` mode: steps `ratio_override` within `0.5–6.0` bounds (`±0.5` Americano/Latte/Flat White/Shaken, `±0.3` Cappuccino/Cortado) and replaces legacy `shot_count` fix with **`Espresso +9g` / `-9g`** (stepping `espresso_g` directly).
    - In `fit_cup` mode: steps **`espresso_g`** directly (`-6g` for `Too Strong`, `+6g` for `Too Milky`, clamped `10–90g` and below `targetFillMl - iceG - syrupG`) so the cup stays comfortably filled while genuinely changing beverage TDS.
  - One-tap helpers inside `DrinkAdjusterSheet` for Espresso tile:
    - **`Use My Espresso Yield`:** pulls live `calculateEspressoShot(methods.espresso.recipe).targetYieldG` clamped to `10–90g`.
    - **`Scale espresso to cup`** (shown when `scale_mode === 'fit_cup'`): calculates the exact `espresso_g` that fits `targetFillMl - iceG` at the drink's `defaultRatio` (e.g. `47g` for an `8 oz` Hot Cafe Latte at `1:3.3`).

### Legacy Compatibility
- If a drink only has legacy `shot_count` / `lock_mode` without `espresso_g` / `scale_mode`:
  - `effectiveScaleMode = recipe.scale_mode ?? (recipe.lock_mode === 'cup' ? 'fit_cup' : 'ratio_locked')`.
  - `effectiveEspressoG = recipe.espresso_g ?? recipe.shot_count * recipe.espresso_per_shot_g`.
  - Existing Shot Lock tests and saved `dialed:v1` recipes continue behaving predictably.

## 6. Pillar 3: Verified Barista Presets & Custom Saving (`src/engine/presetsEngine.ts`)

No fabricated attributions: Mikael Jasin and Muhammad Aga are NOT hardcoded with guessed numbers; instead users can save their exact preferred versions via **Save Custom Preset** (with placeholder `"e.g. Mikael Jasin V60, Muhammad Aga V60"`).

### Built-In Verified Presets
- **Hot V60:**
  - `dialed-hot-v60`: **Dialed Balanced** (`17g`, `1:15`, `93°C`, `650 µm`, 4 pours, generic template).
  - `kasuya-4-6`: **Tetsu Kasuya 4:6** (World Brewers Cup 2016) — `20g`, `1:15` (`300g`), `92°C`, `850 µm`, 5×`20%` pours at `0:00–0:45`, `0:45–1:30`, `1:30–2:15`, `2:15–3:00`, `3:00–3:30` (drawdown `3:25–3:40`).
  - `hoffmann-1cup-v60`: **James Hoffmann 1-Cup V60** (2022) — `15g`, `1:16.7` (`250g`), `98°C`, `550 µm`, 5×`20%` pours at `0:00–0:45` (swirl at `0:10`), `0:45–1:10`, `1:10–1:30`, `1:30–1:50`, `1:50–2:55` (final swirl at `2:00`, drawdown `2:50–3:10`).
  - `hedrick-121`: **Lance Hedrick 1-2-1** (2023) — `15g`, `1:16.7` (`250g`), `95°C`, `700 µm`, 2 pours: `0:00–2:00` (`18%` bloom + swirl), `2:00–2:55` (`82%` steady pour, drawdown `2:40–3:05`).
- **Japanese Iced V60:**
  - `dialed-iced-v60`: **Dialed Flash-Chill** (`20g`, `1:13.5`, `88°C`, `500 µm`, `63/37`, `Ice Last`, `100g` glass ice).
  - `hoffmann-iced-v60`: **James Hoffmann Iced V60** (2020) — `20g`, `1:15.4` (`185g` hot + `123g` ice), `98°C`, `530 µm`, `60/40`, `Ice First`, `0g` glass ice, 3 pours `[25%, 40%, 35%]` at `0:00–0:45`, `0:45–1:30`, `1:30–2:45` (drawdown `2:45–3:00`).
  - `kasuya-4-6-iced`: **Tetsu Kasuya 4:6 Iced** — `20g`, `1:15` (`180g` hot + `120g` ice), `92°C`, `780 µm`, `60/40`, `Ice First`, `0g` glass ice, 5×`20%` pulses at `0:00 / 0:45 / 1:30 / 2:15 / 3:00` (drawdown `3:20–3:35`).
- **Espresso:**
  - `dialed-normale`: **Dialed Classic Normale** (`18g`, `1:2.0`, `93°C`, `275 µm`, `6s`, `25–32s`).
  - `cameron-turbo`: **Modern Turbo Shot** (Cameron et al., *Matter* 2020) — `18g`, `1:2.5`, `93°C`, `350 µm`, `0s`, `15–22s`.
  - `italian-ristretto`: **Classic Ristretto** (`18g`, `1:1.5`, `91°C`, `250 µm`, `4s`, `25–30s`).

### Dynamic Preset Scaling
- When `custom_pour_schedule` is present, `filterCalculator.ts` computes raw cumulative water weights from `hotWaterG * (step.water_pct / 100)`, applying `Pretty Numbers` 5g monotonic rounding when enabled, and preserving signature timings unless `bloom_duration_s` is explicitly changed.
- Tweaking `Dose`, `Ratio`, `Temp`, or `Grind` scales the active preset dynamically without discarding `custom_pour_schedule`.
- Manually clicking `3p / 4p / 5p` detaches `preset_id` and `custom_pour_schedule`, reverting to Dialed's bloom-plus-even-split generator.

## 7. Pillar 4: Bahasa Indonesia (`id`) + English (`en`) Localization (`src/i18n/`)

- Zero-dependency typed dictionaries: `src/i18n/en.ts` defines `TranslationKey`, `src/i18n/id.ts` satisfies `Record<TranslationKey, string>` (compile-time guarantee of 100% key coverage).
- `useTranslation()` hook returns `{ lang, t(key, vars?) }`, interpolating `{token}` placeholders cleanly.
- Language detection: `resolveInitialLanguage(stored)` uses stored `preferences.language` when valid, otherwise `navigator.language?.toLowerCase().startsWith('id') ? 'id' : 'en'`.
- Settings `EN / ID` `SegmentedPill` switches immediately without reload and persists in `dialed:v1`.
- Pure engine formatters (`getFreshnessStatus`, `getRoastDateNudges`, `getMethodTroubleshootSymptoms`, `getDrinkTroubleshootSymptoms`, `calculateFilterBrew` drawdown hint, `calculateDrinkBuild` cup/strength labels, `analyzeTastedScaNotes`) accept optional `lang: Language = 'en'` so zero untranslated English leaks in Indonesian mode while keeping v1 tests clean.
- Natural Indonesian specialty-barista tone keeps universal terms (`V60`, `Espresso`, `Bloom`, `Pour`, `Drawdown`, `Pre-infusion`, `Swirl`, `Ratio`, `Turbo`, `Ristretto`, `Normale`, `Lungo`, `Ice First`, `Ice Last`).
- Bilingual SCA Flavor Wheel displays `labelId` with subtle English subtitle when `lang === 'id'` (e.g., `Bluberi · Blueberry`) and searches across both languages.

## 8. UI Surfaces and One-Screen `390x844` Budget

- **`RecipeCheatsheetPage.tsx`:**
  - Single compact metadata row directly below the header holding two crisp `min-h-[44px]` glass pills side by side: **Preset pill** (e.g., `Kasuya 4:6`) opening `PresetsSheet`, and **Bean pill** (e.g., `Guji · D8 Peak` or `Add Bean`) opening `BeanSheet`. This keeps the Hot V60 cheatsheet inside `390x844` above `Start Brew` without extra vertical bloat.
  - Compact `Bloom 60s` (or `35s`) resettable chip in the control strip whenever `bloom_duration_s` is non-default.
- **`BrewHomePage.tsx`:** shows subtle `Day N · Peak` badge on method cards when `roast_date` is set.
- **`BeanSheet.tsx`:** Bean Name input, clearable `Light / Medium / Dark` Roast Level selector, native `<input type="date" max={todayIso} />` + quick chips (`Today`, `3d`, `7d`, `14d`, `Clear`), live ZHAW freshness card + citation + one-tap physics nudges, Bag SCA Notes picker trigger, `"Sync bean to all methods"`, and `"Clear bean"`.
- **`ScaFlavorWheelSheet.tsx`:** reusable `GlassSheet` (`mode: 'bag' | 'tasting'`, inherits `[data-theme="brew"]` on timer routes), crisp `200x200` 9-segment SVG donut wheel (`role="radiogroup"`, keyboard Arrow/Home/End, compositor `scale(1.04)` active wedge, zero wavy `liquid-refract`), bilingual search input, subcategory horizontal chips, descriptor chips (`min-h-[44px]`, family color dot, max 6 selected), selected summary tray, `Done`.
- **`PresetsSheet.tsx`:** Built-in Presets (author, year, summary), My Custom Presets (load, delete with inline confirm), and Save Current Recipe form (name + optional note, max 20 saved).
- **Post-Brew Summary (`FilterBrewModePage.tsx` & `EspressoBrewModePage.tsx`):** `"What did you taste?"` card with `+ Tag SCA Notes` opening `ScaFlavorWheelSheet` (`mode="tasting"`) and automatic diagnosis bridge banner (`"Fix in Troubleshoot"` -> `TroubleshootSheet` with `highlightedSymptomId`).
- **`DrinkDetailPage.tsx` & `DrinkAdjusterSheet.tsx`:** `Espresso g`, `Ratio 1:X`, and `Ice g` / `Syrup g` tappable parameter tiles, `Ratio-Locked / Fit to Cup` `SegmentedPill`, cup size chips, strength cue pill (`Milkier` / `Balanced` / `Stronger`), `"Use My Espresso Yield"` + `"Scale espresso to cup"` helpers, live `DrinkGlassVisualizer`, Build checklist, Reset, Troubleshoot.
- **`SettingsSheet.tsx`:** adds `EN / ID` `SegmentedPill` language selector above Theme.

## 9. Verification Strategy
- **Vitest unit tests:**
  - `beanEngine.test.ts`: local DST-safe math, future date, all 6 resting curves, nudges & at-limit checks.
  - `scaFlavorWheel.test.ts`: 9 official families, standalone Tier-2 leaves, unique IDs, bilingual EN/ID search, all 4 diagnosis bridge states.
  - `presetsEngine.test.ts`: all built-in presets valid, dynamic scaling preserves signature pour percentages and timings, `Lance Hedrick 1-2-1` keeps `120s` bloom by default, custom preset save/load/delete/max-20 cap.
  - `filterCalculator.test.ts`: `bloom_duration_s` `35 / 45 / 60` shifting windows, drawdown, inline `M:SS` swirl notes, custom schedule scaling with Pretty Numbers.
  - `drinkCalculator.test.ts`: `36g` espresso in `8 oz` `Fit to Cup` Latte -> `168g` milk (`1:4.7`, `Milkier`), `Ratio-Locked` `36g` -> `119g` milk (`1:3.3`), `Use My Espresso Yield`, `Scale espresso to cup` -> `47g`, manual `ice_g` / `syrup_g` overrides, cup overflow.
  - `i18n.test.ts`: exact key parity between `en.ts` and `id.ts`, variable interpolation, locale detection.
  - `storageAdapter` / `useDialedStore`: v1 backwards compatibility with missing v2 optional fields, invalid v2 field rejection, `syncBeanToAllMethods`, `recordBrewTime` clearing `last_tasted_notes`, `resetMethod` preserving `bean` & `custom_presets`, `applyRoastNudge` + Undo.
- **Integration & Playwright QA:**
  - UI flows covering `BeanSheet`, `ScaFlavorWheelSheet`, `PresetsSheet` (save custom Mikael Jasin recipe + reload), Mix `36g` Latte scaling, Post-Brew Tasting -> Troubleshoot bridge under Dark Brew Mode, and live `EN <-> ID` switching.
  - Live Playwright check at `390x844`, `360x800`, and `1280x800` across Light, Dark, Dark Brew Mode, and Indonesian verifying Hot V60 fits above `Start Brew`, zero horizontal overflow, crisp straight card borders and SVG wheel wedges, and offline PWA precache.
