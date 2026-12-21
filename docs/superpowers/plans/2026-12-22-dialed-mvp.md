# Dialed v1.0 (MVP) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Dialed v1.0, an offline-first Liquid Glass pocket coffee brewing cheatsheet, interactive scale-side timer, and peer-reviewed single-variable dial-in guide.

**Architecture:** Pure zero-UI TypeScript calculation engines (`src/engine/`) power Hot V60, Japanese Iced V60, Espresso (including Turbo), Basic Drink Mixing, grinder click calibration, and troubleshooting, tested directly in Vitest. Zustand stores live recipes behind a synchronous `localStorage` adapter (`dialed:v1`) for single-frame offline startup, `HashRouter` handles Capacitor-ready navigation, and `motion/react` + Liquid Glass CSS tokens deliver compositor-only 60fps UI feedback.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), `motion` (`motion/react`), Zustand, React Router (`HashRouter`), `vite-plugin-pwa`, Vitest, React Testing Library, jsdom, Playwright (local QA).

**Spec:** `docs/superpowers/specs/2026-12-22-dialed-mvp-design.md`

## Global Constraints

- Offline-first PWA (`vite-plugin-pwa` Workbox precache), zero network dependency after initial load, Capacitor-ready platform boundary.
- Time to First Brew `<15s` (2 taps from launch), live parameter recalculation `<50ms`, cheatsheet fits cleanly on one `390x844` mobile screen, zero horizontal overflow at `360px+` widths.
- Liquid Glass over warm coffee ambient backdrop (no generic blue-purple gradients, no nested `backdrop-filter`, max 1 SVG `#liquid-glass` refraction lens per screen, `-webkit-backdrop-filter` for Safari, `prefers-reduced-transparency` + `@supports` opaque fallbacks).
- 60fps compositor-only animations (`transform` / `opacity` only via `motion/react` and CSS) with 3-tier `prefers-reduced-motion` gating.
- Custom `1.75px` stroke coffee-craft SVG icons (zero emoji in UI chrome, zero generic AI sparkle/robot glyphs), tabular monospace numerals (`tabular-nums`), WCAG AA (`>=4.5:1`) Light/Dark and WCAG AAA (`>9:1`) Dark Brew Mode, `>=44px` touch targets (`48px` on Adjuster sheet steppers).
- Single-variable Troubleshoot fixes with peer-reviewed `science_note` behind `"Why?"` toggle, 5-second Undo toast, and non-destructive grinder switching.
- Enforce `antislop`, `antislop-ui`, `antislop-human`, `antislop-layoutmobile`, `antislop-copywriting`, and `antislop-code`.

## Review Focus

1. Corrupt or wrong-version JSON under `localStorage` key `dialed:v1` -> hydrates cleanly to defaults without throwing (pinned in Task 6).
2. Tiny filter dose (`10g`, `1:10`, `5 pours`, `pretty_numbers: true`) -> monotonic `>=5g` steps summing exactly to `100g` within `±2%` (pinned in Task 3).
3. Brew timer Pause/Resume spanning a 3-second pre-pour warning or step boundary -> fires each audio/haptic cue at most once without duplicate triggers (pinned in Task 6).
4. Switching active grinder to a narrower-range grinder (`niche-zero`, max `780 µm`) and back (`timemore-c5-esp`) on a `950 µm` recipe -> preserves `950 µm` untouched while displaying `At grinder limit` on Niche Zero (pinned in Tasks 2 and 6).
5. Applying a Troubleshoot ratio delta on a `Turbo` espresso shot (turning `style` into `'custom'`) then tapping `Normale` -> restores `25–32s`, `275 µm`, and `6s` pre-infusion (pinned in Task 4).

## File Structure

- `package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig*.json`, `index.html`, `public/icon.svg` — scaffold, PWA manifest, Workbox precaching, Vitest config.
- `src/styles/tokens.css`, `src/styles/glass.css` — Light, Dark, and Dark Brew Mode tokens, warm ambient backdrops, Liquid Glass tiers, SVG `#liquid-glass` filter support, reduced-transparency & reduced-motion fallbacks.
- `src/engine/types.ts` — domain interfaces, union types, parameter safe bounds.
- `src/engine/defaults.ts` — default recipes for Hot V60, Japanese Iced V60, Espresso, all 6 drinks, 5 grinder presets, and peer-reviewed source metadata.
- `src/engine/grinderEngine.ts` — bidirectional micron/click conversion, clamping, slider intersection bounds, temperature formatting.
- `src/engine/filterCalculator.ts` — Hot/Iced V60 math, bloom anchoring, Pretty Numbers rounding, pour templates, grind-shifted drawdown hint.
- `src/engine/espressoCalculator.ts` — shot/style presets (`Ristretto`, `Normale`, `Lungo`, `Turbo`), Turbo exit restoration, yield and flow math.
- `src/engine/drinkCalculator.ts` — Shot Lock and Cup Lock math for all 6 drinks, small-format caps, anchored ice tiers, overflow labeling, bounded `ratio_override`.
- `src/engine/troubleshootEngine.ts` — method- and drink-aware single-variable symptoms, micron-normalized click deltas, `science_note` citations, grind-shifted detection.
- `src/store/storageAdapter.ts`, `src/store/useDialedStore.ts` — versioned persistence adapter (`dialed:v1`), reactive actions, Undo snapshot state.
- `src/hooks/useBrewTimer.ts`, `src/hooks/useAudioCues.ts`, `src/hooks/useWakeLock.ts`, `src/hooks/useReducedMotion.ts` — drift-free clock, Web Audio chimes + Android haptics, Screen Wake Lock, tiered reduced motion.
- `src/components/icons/CoffeeIcons.tsx`, `src/components/icons/PourVisualizer.tsx`, `src/components/icons/DrinkGlassVisualizer.tsx` — custom `1.75px` SVG icons, animated pour guides, proportional drink glass.
- `src/components/ui/AmbientBackdrop.tsx`, `src/components/ui/GlassCard.tsx`, `src/components/ui/GlassSheet.tsx`, `src/components/ui/SegmentedPill.tsx`, `src/components/ui/UndoToast.tsx`, `src/components/layout/AppShell.tsx` — Liquid Glass primitives and chrome.
- `src/features/brew/` — `BrewHomePage.tsx`, `RecipeCheatsheetPage.tsx`, `ParameterAdjusterSheet.tsx`, `IceSplitSheet.tsx`.
- `src/features/timer/` — `FilterBrewModePage.tsx`, `EspressoBrewModePage.tsx`.
- `src/features/mix/` — `MixHomePage.tsx`, `DrinkDetailPage.tsx`.
- `src/features/troubleshoot/TroubleshootSheet.tsx`, `src/features/settings/SettingsSheet.tsx`, `src/features/settings/ScienceSourcesModal.tsx`.
- `src/App.tsx`, `src/main.tsx` — `HashRouter` route map and app bootstrap.

---

### Task 1: Project Scaffold, PWA Setup, Git Init & Liquid Glass Tokens

**Files:**
- Create: `package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `index.html`, `public/icon.svg`, `src/styles/tokens.css`, `src/styles/glass.css`, `src/test/setup.ts`, `src/main.tsx`, `src/App.tsx`, `src/__tests__/smoke.test.tsx`

**Interfaces:**
- Consumes: none.
- Produces: runnable Vite + Tailwind v4 + `vite-plugin-pwa` + Vitest baseline and CSS classes `.glass-card`, `.glass-sheet`, `.glass-pill`, `.liquid-refract`, `.tabular-nums`, plus theme attribute `[data-theme="light" | "dark" | "brew"]`.

- [ ] **Step 1: Initialize git repo and install dependencies**
  Run `git init` in `d:\Antigravity\Dialed`. Create `package.json` and install runtime deps (`react`, `react-dom`, `react-router-dom`, `zustand`, `motion`) and dev deps (`vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/vite`, `vite-plugin-pwa`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`). Add scripts: `dev`, `build` (`tsc -b && vite build`), `preview`, `test` (`vitest run`), `typecheck` (`tsc --noEmit`).

- [ ] **Step 2: Configure Vite, Vitest, TypeScript, HTML, and PWA manifest**
  Configure `vite.config.ts` with `@vitejs/plugin-react`, `@tailwindcss/vite`, and `VitePWA` (`registerType: 'autoUpdate'`, Workbox precache `globPatterns: ['**/*.{js,css,html,svg,png,woff2}']`, manifest `name: 'Dialed'`, `short_name: 'Dialed'`, `display: 'standalone'`, `theme_color: '#0F0D0B'`, `background_color: '#F4EFE8'`, icon `public/icon.svg` crafted as a geometric V60/scale vector mark). Configure `vitest.config.ts` (`environment: 'jsdom'`, `setupFiles: ['./src/test/setup.ts']`). Add `index.html` with `viewport-fit=cover` and anti-FOUC inline theme script reading `dialed:v1`.

- [ ] **Step 3: Author `src/styles/tokens.css` and `src/styles/glass.css`**
  Implement the exact color tokens from spec Section 8.3 for `[data-theme="light"]`, `[data-theme="dark"]`, and `[data-theme="brew"]`, warm coffee atmospheric radial backdrop pools, `.glass-card` (`blur(16px) saturate(160%)` + `-webkit-backdrop-filter`, masked `::before` `135deg` `1px` specular rim, layered shadow + inset highlights, `::after` inline SVG `feTurbulence` grain at `opacity: 0.04`), `.glass-sheet` (`blur(24px) saturate(175%)`), `.liquid-refract` (`filter: url(#liquid-glass)`), `@supports not (backdrop-filter: blur(1px))` fallback, `@media (prefers-reduced-transparency: reduce)` solid fills, and `@media (prefers-reduced-motion: reduce)` tiered overrides (`0.01ms` backstop + disabling refraction/ambient drift).

- [ ] **Step 4: Write failing smoke test**
  Create `src/__tests__/smoke.test.tsx`:
  ```tsx
  import { render, screen } from '@testing-library/react';
  import { expect, test } from 'vitest';
  import App from '../App';

  test('renders Dialed shell', () => {
    render(<App />);
    expect(screen.getByText('Dialed')).toBeInTheDocument();
  });
  ```

- [ ] **Step 5: Run smoke test to verify failure, implement minimal `src/main.tsx` and `src/App.tsx`, verify pass and PWA build**
  Run `npx vitest run src/__tests__/smoke.test.tsx` (expect FAIL). Create `src/main.tsx` importing `tokens.css` and `glass.css`, and minimal `src/App.tsx` rendering `"Dialed"`. Re-run `npx vitest run src/__tests__/smoke.test.tsx` (expect PASS) and `npm run build` (expect `dist/sw.js` and `dist/manifest.webmanifest` created).

- [ ] **Step 6: Commit**
  `git add . && git commit -m "chore: scaffold Dialed PWA with Liquid Glass tokens"`

---

### Task 2: Domain Types, Defaults & Grinder Calibration Engine

**Files:**
- Create: `src/engine/types.ts`, `src/engine/defaults.ts`, `src/engine/grinderEngine.ts`, `src/engine/__tests__/grinderEngine.test.ts`

**Interfaces:**
- Consumes: none.
- Produces:
  - All interfaces from spec Section 4 (`BrewMethodId`, `DrinkId`, `PourCount`, `IcePlacement`, `ShotSize`, `EspressoStyle`, `DrinkMode`, `DrinkLockMode`, `ShotCount`, `CupSizeOz`, `FilterRecipeConfig`, `EspressoRecipeConfig`, `DrinkRecipeConfig`, `UserPreferences`, `PersistedStateV1`, `MethodState`, `DrinkState`, `GrinderId`).
  - `PARAMETER_BOUNDS`, `GRINDER_PRESETS`, `SCIENCE_SOURCES`, `createDefaultState() -> PersistedStateV1`, `getDefaultMethodRecipe(id) -> RecipeConfig`, `getDefaultDrinkRecipe(id) -> DrinkRecipeConfig`.
  - `getGrinderPreset(id: GrinderId) -> GrinderPreset`
  - `micronsToSetting(microns: number, grinderId: GrinderId) -> { label: string; shortLabel: string; clicks: number; clampedMicrons: number; atLimit: 'min' | 'max' | null }`
  - `stepSettingByClicks(microns: number, deltaClicks: number, grinderId: GrinderId, methodBounds: { min: number; max: number }) -> number`
  - `micronDeltaToClicks(absMicrons: number, grinderId: GrinderId) -> number`
  - `getSliderGrindBounds(grinderId: GrinderId, methodBounds: { min: number; max: number }) -> { min: number; max: number; step: number }`
  - `formatTemp(tempC: number, unit: 'C' | 'F') -> string`

- [ ] **Step 1: Write failing tests in `src/engine/__tests__/grinderEngine.test.ts`**
  Assert:
  - `micronsToSetting(650, 'timemore-c5-esp')` -> `{ label: '1.6.0', clicks: 80, atLimit: null }`
  - `micronsToSetting(605, 'timemore-c5-esp')` -> `{ label: '1.5.2', clicks: 77, atLimit: null }`
  - `micronsToSetting(500, 'timemore-c5-esp')` -> `{ label: '1.4.0', clicks: 70, atLimit: null }`
  - `micronsToSetting(275, 'timemore-c5-esp')` -> `{ label: '1.1.0', clicks: 55, atLimit: null }`
  - `comandante-c40`: `275 -> '9 clicks'`, `500 -> '17 clicks'`, `650 -> '22 clicks'`
  - `1zpresso-k-ultra`: `275 -> '3.5'`, `500 -> '5.4'`, `650 -> '6.6'`
  - `niche-zero`: `275 -> '16'`, `500 -> '31'`, `650 -> '41'`
  - `generic-microns`: `500 -> '500 µm'`
  - Review Focus #4: `micronsToSetting(950, 'niche-zero')` returns `label: '50'`, `clampedMicrons: 780`, `atLimit: 'max'`
  - `getSliderGrindBounds('niche-zero', { min: 350, max: 1200 })` returns `{ min: 350, max: 780, step: 15 }`
  - `micronDeltaToClicks(45, 'comandante-c40') === 2`, `micronDeltaToClicks(45, 'timemore-c5-esp') === 3`, `micronDeltaToClicks(45, '1zpresso-k-ultra') === 4`, `micronDeltaToClicks(15, 'comandante-c40') === 1`
  - `stepSettingByClicks(650, -3, 'timemore-c5-esp', { min: 350, max: 1200 }) === 605`
  - `formatTemp(93, 'C') === '93°C'` and `formatTemp(93, 'F') === '199°F'`

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run src/engine/__tests__/grinderEngine.test.ts` (expect FAIL).

- [ ] **Step 3: Implement `types.ts`, `defaults.ts`, and `grinderEngine.ts`**
  Copy exact safe bounds, default Hot V60 (`17g`, `1:15`, `93°C`, `650 µm`, `4p`, `pretty_numbers: false`), Japanese Iced V60 (`20g`, `1:13.5`, `88°C`, `500 µm`, `3p`, `pretty_numbers: true`, `ice_last`, `63/37`, `serving_ice_g: 100`), Espresso (`Double 18g`, `Normale 1:2.0`, `93°C`, `275 µm`, `pre_infusion_s: 6`, `25–32s`), all 6 drinks, 3/4/5 pour templates, all 5 grinder presets, and all 6 peer-reviewed `SCIENCE_SOURCES` verbatim from spec Sections 3.5, 4, 5.1–5.4.

- [ ] **Step 4: Run test to verify pass**
  Run: `npx vitest run src/engine/__tests__/grinderEngine.test.ts` (expect PASS).

- [ ] **Step 5: Commit**
  `git add src/engine && git commit -m "feat: add domain types, defaults, and grinder calibration engine"`

---

### Task 3: Pour-Over & Japanese Iced V60 Calculator

**Files:**
- Create: `src/engine/filterCalculator.ts`, `src/engine/__tests__/filterCalculator.test.ts`

**Interfaces:**
- Consumes: `FilterRecipeConfig`, `PourTemplateStep` from `src/engine/types.ts`.
- Produces:
  - `ComputedPourStep`: `{ index: number; label: string; startS: number; endS: number; deltaG: number; cumulativeG: number; note: string; technique: 'bloom' | 'spiral' | 'concentric' | 'center' | 'swirl' }`
  - `FilterBrewPlan`: `{ totalLiquidG: number; hotWaterG: number; serverIceG: number; servingIceG: number; steps: ComputedPourStep[]; expectedDrawdownMinS: number; expectedDrawdownMaxS: number; baseDrawdownMinS: number; baseDrawdownMaxS: number; drawdownDeltaS: number; drawdownHint: string | null }`
  - `calculateFilterBrew(recipe: FilterRecipeConfig) -> FilterBrewPlan`
  - `formatDuration(seconds: number) -> string` (e.g. `150 -> '2:30'`)

- [ ] **Step 1: Write failing tests in `src/engine/__tests__/filterCalculator.test.ts`**
  Assert:
  - Hot V60 default (`17g`, `1:15`, `4p`, `pretty_numbers: false`): `totalLiquidG: 255`, `hotWaterG: 255`, `serverIceG: 0`, steps `[{51,51},{68,119},{68,187},{68,255}]`, `expectedDrawdownMinS: 150`, `expectedDrawdownMaxS: 165`, `drawdownHint: null`.
  - Hot V60 with `pretty_numbers: true`: all cumulative values divisible by `5`, strictly increasing, final cumulative `255` (within `±2%`).
  - Japanese Iced V60 default (`20g`, `1:13.5`, `63/37`, `serving_ice_g: 100`, `3p`, `pretty_numbers: true`): `totalLiquidG: 270`, `hotWaterG: 170`, `serverIceG: 100`, `servingIceG: 100` (excluded from `totalLiquidG`), steps `[{50,50},{60,110},{60,170}]`.
  - Review Focus #2: Hot V60 tiny dose (`10g`, `1:10`, `5p`, `pretty_numbers: true`): every step `deltaG >= 5`, strictly monotonic cumulatives, final cumulative `100`, `|final - 100| / 100 <= 0.02`.
  - Changing `pour_count` (`3`, `4`, `5`) updates step count, time windows, and base drawdown window from template.
  - Grind-shift drawdown: Hot V60 at `560 µm` shifts `delta_s = +20`, `expectedDrawdownMinS: 170`, `expectedDrawdownMaxS: 185`, `drawdownHint` contains `'slower'`; at `640 µm` (`|delta_s| < 5`), `drawdownHint` is `null`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run src/engine/__tests__/filterCalculator.test.ts` (expect FAIL).

- [ ] **Step 3: Implement `src/engine/filterCalculator.ts`**
  Follow spec Section 5.1 exactly (dose-anchored bloom capped at `0.45 * hotWater_g`, even split across `pour_count - 1`, Pretty Numbers `round5` with `±2%` total check and strict `[prev + 5, finalTotal - 5 * remainingSteps]` clamping, technique tag derived from step index/note).

- [ ] **Step 4: Run test to verify pass**
  Run: `npx vitest run src/engine/__tests__/filterCalculator.test.ts` (expect PASS).

- [ ] **Step 5: Commit**
  `git add src/engine/filterCalculator.ts src/engine/__tests__/filterCalculator.test.ts && git commit -m "feat: add filter and Japanese iced V60 calculation engine"`

---

### Task 4: Espresso & Basic Drink Mixing Calculators

**Files:**
- Create: `src/engine/espressoCalculator.ts`, `src/engine/drinkCalculator.ts`, `src/engine/__tests__/espressoCalculator.test.ts`, `src/engine/__tests__/drinkCalculator.test.ts`

**Interfaces:**
- Consumes: `EspressoRecipeConfig`, `EspressoStyle`, `ShotSize`, `DrinkRecipeConfig`, `CupSizeOz`, `ShotCount` from `src/engine/types.ts`.
- Produces:
  - `applyEspressoShotSize(recipe: EspressoRecipeConfig, shotSize: ShotSize) -> EspressoRecipeConfig`
  - `applyEspressoStyle(recipe: EspressoRecipeConfig, style: Exclude<EspressoStyle, 'custom'>) -> EspressoRecipeConfig`
  - `calculateEspressoShot(recipe: EspressoRecipeConfig) -> { targetYieldG: number; avgFlowGps: number; targetWindowMinS: number; targetWindowMaxS: number; preInfusionS: number }`
  - `DRINK_RATIO_BOUNDS`: per-drink `{ defaultRatio, min, max, step, allowedCupSizes, allowedShotCounts, smallFormat }`
  - `calculateDrinkBuild(recipe: DrinkRecipeConfig) -> { espressoG: number; effectiveRatio: number; totalVolumeMl: number; targetFillMl: number; cupCapacityMl: number; cupFillPct: number; cupLabel: string; isOverflow: boolean; allowedCupSizes: CupSizeOz[]; allowedShotCounts: ShotCount[]; layers: Array<{ id: string; label: string; ingredient: string; amountG: number; cumulativeG: number; proportion: number; note: string }> }`

- [ ] **Step 1: Write failing tests in `espressoCalculator.test.ts` and `drinkCalculator.test.ts`**
  Assert:
  - Espresso default Double/Normale (`18g`, `1:2.0`, `6s` pre-inf, `25–32s`): `targetYieldG: 36`, `avgFlowGps` ≈ `1.6` (`36 / (28.5 - 6)`).
  - `applyEspressoShotSize` sets `single -> 9g`, `double -> 18g`, `quad -> 36g`.
  - `applyEspressoStyle(base, 'turbo')` sets `style: 'turbo'`, `ratio: 2.5`, `grind_microns: 350`, `pre_infusion_s: 0`, `target_time_min_s: 15`, `target_time_max_s: 22`.
  - Review Focus #5: start in `turbo`, mutate `ratio: 2.7` + `style: 'custom'`, then `applyEspressoStyle(modified, 'normale')` -> restores `style: 'normale'`, `ratio: 2.0`, `grind_microns: 275`, `pre_infusion_s: 6`, `target_time_min_s: 25`, `target_time_max_s: 32`.
  - Switching `normale -> ristretto` preserves manual `grind_microns: 260`.
  - Drink Shot Lock: `Americano` iced 4 shots hits `totalVolumeMl: 536` (`72 + 324 + 140`) -> `isOverflow: true`, `cupLabel: '20 oz+ / Split into 2 cups'`.
  - Drink Cup Lock full-cup (`Cafe Latte` iced `12 oz`, `targetFillMl: 302`): anchors ice to `100g` and scales espresso + milk to fill remaining `202ml` while keeping `1:3.3` ratio.
  - Drink Cup Lock small-format (`Cortado` `8 oz`, `2 shots`): caps espresso at `36g`, milk `36g`, `totalVolumeMl: 72`, `cupFillPct` ≈ `30` (does NOT inflate espresso to `102g`).
  - `Iced Shaken Espresso` scales shaker ice `60 / 100 / 140g` for `1 / 2 / 4` shots.
  - `ratio_override` changes effective coffee-to-liquid ratio on all 6 drinks (e.g., `Cafe Latte` `ratio_override: 3.8` lowers espresso proportion).

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run src/engine/__tests__/espressoCalculator.test.ts src/engine/__tests__/drinkCalculator.test.ts` (expect FAIL).

- [ ] **Step 3: Implement `espressoCalculator.ts` and `drinkCalculator.ts`**
  Follow spec Sections 5.3, 5.4, and Section 11 calls #4–#7 strictly.

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/engine/__tests__/espressoCalculator.test.ts src/engine/__tests__/drinkCalculator.test.ts` (expect PASS).

- [ ] **Step 5: Commit**
  `git add src/engine/espressoCalculator.ts src/engine/drinkCalculator.ts src/engine/__tests__/ && git commit -m "feat: add espresso and drink mixing calculation engines"`

---

### Task 5: Method-Aware & Drink-Aware Troubleshoot Engine

**Files:**
- Create: `src/engine/troubleshootEngine.ts`, `src/engine/__tests__/troubleshootEngine.test.ts`

**Interfaces:**
- Consumes: `RecipeConfig`, `DrinkRecipeConfig`, `GrinderId` from `src/engine/types.ts`, `calculateFilterBrew` from `filterCalculator.ts`, `grinderEngine.ts`, `DRINK_RATIO_BOUNDS` from `drinkCalculator.ts`.
- Produces:
  - `TroubleshootFix`: `{ id: string; label: string; kind: string; delta: number; disabled: boolean; disabledReason?: string }`
  - `TroubleshootSymptom`: `{ id: string; title: string; diagnosis: string; scienceNote: string; citation: string; detected: boolean; fixes: TroubleshootFix[]; adviceOnly?: string }`
  - `getMethodTroubleshootSymptoms(recipe: RecipeConfig, grinderId: GrinderId, lastRecordedTimeS: number | null) -> TroubleshootSymptom[]`
  - `applyMethodFix(recipe: RecipeConfig, fix: TroubleshootFix, grinderId: GrinderId) -> { recipe: RecipeConfig; note: string; summary: string }`
  - `getDrinkTroubleshootSymptoms(recipe: DrinkRecipeConfig) -> TroubleshootSymptom[]`
  - `applyDrinkFix(recipe: DrinkRecipeConfig, fix: TroubleshootFix) -> { recipe: DrinkRecipeConfig; note: string; summary: string }`

- [ ] **Step 1: Write failing tests in `src/engine/__tests__/troubleshootEngine.test.ts`**
  Assert:
  - Hot V60 `Too Sour / Acidic` on `timemore-c5-esp` labels first fix `-3 clicks`, on `comandante-c40` labels `-2 clicks`, on `1zpresso-k-ultra` labels `-4 clicks`, on `generic-microns` labels `-45 µm`.
  - Applying `Grind -45 µm` changes ONLY `grind_microns` (`650 -> 605`) leaving `dose_g`, `ratio`, `water_temp_c`, and `pour_count` identical, and produces `note` referencing `1.5.2`.
  - At min temp (`80°C`), `Temp -2°C` fix has `disabled: true` and `disabledReason: 'At limit'`.
  - Grind-shifted detection: Hot V60 at `560 µm` (expected window `170–185s`) with `lastRecordedTimeS: 175` flags NO symptom as `detected: true`; with `lastRecordedTimeS: 210` flags `Drawdown Too Slow (Stalled)` as `detected: true`.
  - Espresso includes `Sour + Bitter / Channeling` citing `Cameron et al., 2020` with coarser grind (`+30 µm`) and `Dose -1.0g` single-variable fixes.
  - Every symptom across Hot V60, Japanese Iced V60, Espresso, and Drink Mixing has non-empty `scienceNote` and `citation`.
  - Drink `Too Strong` fix mutates `ratio_override` upward within `DRINK_RATIO_BOUNDS` for `Cafe Latte` (and all drinks).

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run src/engine/__tests__/troubleshootEngine.test.ts` (expect FAIL).

- [ ] **Step 3: Implement `src/engine/troubleshootEngine.ts`**
  Implement all four symptom-to-fix tables from spec Section 7 verbatim, including `applyMethodFix` ratio edits setting Espresso `style = 'custom'`.

- [ ] **Step 4: Run test to verify pass**
  Run: `npx vitest run src/engine/__tests__/troubleshootEngine.test.ts` (expect PASS).

- [ ] **Step 5: Commit**
  `git add src/engine/troubleshootEngine.ts src/engine/__tests__/troubleshootEngine.test.ts && git commit -m "feat: add research-backed single-variable troubleshoot engine"`

---

### Task 6: Persistent Store & Drift-Free Timer / Audio / WakeLock Hooks

**Files:**
- Create: `src/store/storageAdapter.ts`, `src/store/useDialedStore.ts`, `src/hooks/useBrewTimer.ts`, `src/hooks/useAudioCues.ts`, `src/hooks/useWakeLock.ts`, `src/hooks/useReducedMotion.ts`, `src/store/__tests__/useDialedStore.test.ts`, `src/hooks/__tests__/useBrewTimer.test.ts`

**Interfaces:**
- Consumes: `src/engine/defaults.ts`, `src/engine/types.ts`, `src/engine/espressoCalculator.ts`, `src/engine/troubleshootEngine.ts`.
- Produces:
  - `StorageAdapter`: `{ getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }`
  - `useDialedStore` actions: `updateMethodRecipe`, `resetMethod`, `recordBrewTime`, `clearMethodNote`, `updateDrinkRecipe`, `resetDrink`, `clearDrinkNote`, `updatePreferences`, `applyMethodTroubleshoot`, `applyDrinkTroubleshoot`, `undoLastTroubleshoot`, `clearUndoToast`.
  - `useBrewTimer({ cues?: TimerCue[]; onCue?: (cue: TimerCue) => void }) -> { elapsedMs: number; status: 'idle' | 'running' | 'paused' | 'finished'; start(): void; pause(): void; resume(): void; restart(): void; finish(): number }`
  - `useAudioCues(soundEnabled: boolean, hapticsEnabled: boolean) -> { unlock(): void; playWarning(): void; playStepStart(): void; playComplete(): void }`
  - `useWakeLock(active: boolean) -> { supported: boolean; locked: boolean }`
  - `useReducedMotion() -> boolean`

- [ ] **Step 1: Write failing tests in `useDialedStore.test.ts` and `useBrewTimer.test.ts`**
  Assert:
  - Review Focus #1: corrupt JSON (`"{bad"`) and wrong version (`{ version: 99 }`) under `dialed:v1` load cleanly as `createDefaultState()` without throwing.
  - Review Focus #4: changing `preferences.grinder_id` from `'timemore-c5-esp'` to `'niche-zero'` and back leaves `methods['hot-v60'].recipe.grind_microns` untouched (`950`).
  - `applyMethodTroubleshoot` saves `lastUndo`, updates recipe + `dial_in_note`; `undoLastTroubleshoot` restores exact prior recipe and note.
  - `resetMethod` resets recipe, clears `dial_in_note`, and clears `last_recorded_time_s`.
  - Review Focus #3: with fake timers and `performance.now()` mocked, starting `useBrewTimer`, advancing to `41.5s`, pausing, resuming, and advancing past `42s` (3s pre-pour cue) and `45s` (step boundary) invokes `onCue` **exactly once** for each cue ID.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run src/store/__tests__/useDialedStore.test.ts src/hooks/__tests__/useBrewTimer.test.ts` (expect FAIL).

- [ ] **Step 3: Implement storage adapter, Zustand store, and hooks**
  Anchor `useBrewTimer` to `performance.now()` minus paused offset (driven by `requestAnimationFrame` with `100ms` interval fallback for throttled background tabs). Track `firedCueIds` in a `Set` ref cleared only on `restart()`. Guard `navigator.wakeLock` and `navigator.vibrate` cleanly for iOS Safari. Keep `lastUndo` in-memory only (excluded from persisted `dialed:v1`).

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/store/__tests__/useDialedStore.test.ts src/hooks/__tests__/useBrewTimer.test.ts` (expect PASS).

- [ ] **Step 5: Commit**
  `git add src/store src/hooks && git commit -m "feat: add persistent store, drift-free timer, audio, and wake-lock hooks"`

---

### Task 7: Liquid Glass UI Primitives, Custom Coffee SVG Icons & Animated Visualizers

**Files:**
- Create: `src/components/icons/CoffeeIcons.tsx`, `src/components/icons/PourVisualizer.tsx`, `src/components/icons/DrinkGlassVisualizer.tsx`, `src/components/ui/AmbientBackdrop.tsx`, `src/components/ui/GlassCard.tsx`, `src/components/ui/GlassSheet.tsx`, `src/components/ui/SegmentedPill.tsx`, `src/components/ui/UndoToast.tsx`, `src/components/layout/AppShell.tsx`, `src/components/__tests__/Visualizers.test.tsx`

**Interfaces:**
- Consumes: `DrinkBuildPlan` layer structure, `useReducedMotion`, `motion/react`, `glass.css` classes.
- Produces:
  - Icons (`1.75px` stroke, `currentColor`, `aria-hidden` by default): `HotV60Icon`, `IcedV60Icon`, `EspressoIcon`, `MixGlassIcon`, `DoseIcon`, `RatioIcon`, `TempIcon`, `GrindIcon`, `IceIcon`, `WaterDropIcon`, `ScienceIcon`, `GearIcon`, `BackIcon`, `CloseIcon`, `SoundOnIcon`, `SoundOffIcon`, `ResetIcon`, `CheckIcon`, `WarningIcon`.
  - `PourVisualizer({ technique, active })` supporting `'bloom' | 'spiral' | 'concentric' | 'center' | 'swirl' | 'flash_chill'`.
  - `DrinkGlassVisualizer({ layers, cupFillPct, mode, checkedIds })` rendering proportional SVG glass layers animated via compositor-only `transform: scaleY` + `opacity` (bottom origin).
  - `AmbientBackdrop()`, `GlassCard({ refract?, className?, children, ... })`, `GlassSheet({ open, title, onClose, children })`, `SegmentedPill({ layoutId, options, value, onChange })`, `UndoToast({ toast, onUndo, onDismiss })`, `AppShell({ showNav?, headerRight?, children })` (includes single global `<svg>` `#liquid-glass` filter definition, top header, floating glass `Brew / Mix` bottom nav pill).

- [ ] **Step 1: Write failing tests in `src/components/__tests__/Visualizers.test.tsx`**
  Assert:
  - `DrinkGlassVisualizer` renders a layer element for each computed drink layer with `data-ingredient` and honest `cupFillPct` accessible label (e.g., `'30% full'`).
  - `PourVisualizer` renders distinct SVG diagram labels for all 6 techniques and disables loop animations when `prefers-reduced-motion: reduce` matches.
  - `SegmentedPill` fires `onChange` and renders `aria-pressed` / `role="tab"` semantics with minimum `44px` tap target class.
  - `UndoToast` renders summary + `Undo` button and triggers `onUndo`.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run src/components/__tests__/Visualizers.test.tsx` (expect FAIL).

- [ ] **Step 3: Implement icons, visualizers, Liquid Glass primitives, and `AppShell`**
  Use `motion/react` `layoutId` spring (`stiffness: 420, damping: 32`) on `SegmentedPill`, `whileTap={{ scale: 0.96 }}` on interactive cards/buttons, `AnimatePresence` slide/fade on `GlassSheet` and `mode="popLayout"` on `UndoToast`. Apply `refract` SVG filter to at most one hero element per screen.

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/components/__tests__/Visualizers.test.tsx` (expect PASS).

- [ ] **Step 5: Commit**
  `git add src/components && git commit -m "feat: add Liquid Glass primitives, coffee SVG icons, and visualizers"`

---

### Task 8: Brew Home, Recipe Cheatsheet, Parameter Adjuster & Ice Split Sheets

**Files:**
- Create: `src/features/brew/BrewHomePage.tsx`, `src/features/brew/RecipeCheatsheetPage.tsx`, `src/features/brew/ParameterAdjusterSheet.tsx`, `src/features/brew/IceSplitSheet.tsx`, `src/features/brew/__tests__/RecipeCheatsheet.test.tsx`

**Interfaces:**
- Consumes: `useDialedStore`, `filterCalculator.ts`, `espressoCalculator.ts`, `grinderEngine.ts`, Task 7 UI primitives & icons.
- Produces: routes `/` (`BrewHomePage`) and `/brew/:methodId` (`RecipeCheatsheetPage`) opening `ParameterAdjusterSheet`, `IceSplitSheet`, `onOpenTroubleshoot` callback, and navigating to `/brew/:methodId/timer`.

- [ ] **Step 1: Write failing tests in `src/features/brew/__tests__/RecipeCheatsheet.test.tsx`**
  Assert:
  - Tapping `Japanese Iced V60` on `BrewHomePage` opens `/brew/japanese-iced-v60` showing `20g`, `1:13.5`, `170g` hot water, and `100g` server ice.
  - Tapping the `Dose` tile opens `ParameterAdjusterSheet` with `48px` `−/+` steppers; tapping `+` updates displayed pour targets live behind the sheet.
  - Switching `Ice First / Ice Last` updates the displayed mode badge; opening `Ice Split` adjusts `hot_water_pct` and `serving_ice_g`.
  - Under `temp_unit: 'F'`, Temp tile renders `°F` while store keeps `°C`.
  - `Espresso` cheatsheet renders `Single / Double / Quad` and `Ristretto / Normale / Lungo / Turbo` chips; tapping `Turbo` updates window to `15–22s` and grind to `1.2.0`.
  - Tapping `Reset` restores defaults and clears dial-in note.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run src/features/brew/__tests__/RecipeCheatsheet.test.tsx` (expect FAIL).

- [ ] **Step 3: Implement Brew Home, Cheatsheet, Parameter Adjuster, and Ice Split sheets**
  Tune spacing so the entire cheatsheet (`header`, optional note pill, `2x2` parameter tile grid, compact control strip, pour table with mini `PourVisualizer` icons or Espresso yield/flow card, sticky `Troubleshoot` + `Start Brew` bar) fits scannably inside `390x844` without crowding. Show subtle `At grinder limit` badge on Grind tile when `atLimit !== null`.

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/features/brew/__tests__/RecipeCheatsheet.test.tsx` (expect PASS).

- [ ] **Step 5: Commit**
  `git add src/features/brew && git commit -m "feat: add Brew home, recipe cheatsheet, and adjuster sheets"`

---

### Task 9: Live Brew Modes (Filter & Espresso) & Post-Brew Summaries

**Files:**
- Create: `src/features/timer/FilterBrewModePage.tsx`, `src/features/timer/EspressoBrewModePage.tsx`, `src/features/timer/__tests__/BrewModes.test.tsx`

**Interfaces:**
- Consumes: `useDialedStore`, `useBrewTimer`, `useAudioCues`, `useWakeLock`, `filterCalculator.ts`, `espressoCalculator.ts`, Task 7 visualizers & glass primitives.
- Produces: `/brew/hot-v60/timer`, `/brew/japanese-iced-v60/timer` (`FilterBrewModePage`), and `/brew/espresso/timer` (`EspressoBrewModePage`).

- [ ] **Step 1: Write failing tests in `src/features/timer/__tests__/BrewModes.test.tsx`**
  Assert:
  - Both Brew Modes enforce `data-theme="brew"` on their root container even when global theme is `'light'`.
  - `Japanese Iced V60` pre-start banner displays `"Add 100g ice to server before placing the dripper."` for `ice_first` and `"Rinse filter over sink or bowl. Keep server empty and cool."` for `ice_last`.
  - Starting, advancing past final pour, and tapping `Finish Brew` records `last_recorded_time_s`, shows grind-shifted status badge (`Fast` / `In Window` / `Slow`), and renders the `Flash Chill (+100g ice & 20s swirl)` card when `ice_last`.
  - `Restart` resets immediately at `<=10s`, and shows inline confirmation prompt at `>10s`.
  - `EspressoBrewModePage` transitions `Pre-Infusion` -> `Pulling Shot` (skipped when `pre_infusion_s === 0`), and `Stop Shot` records `last_recorded_time_s` and displays `Fast` / `In Window` / `Slow` badge + `Troubleshoot` button.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run src/features/timer/__tests__/BrewModes.test.tsx` (expect FAIL).

- [ ] **Step 3: Implement `FilterBrewModePage` and `EspressoBrewModePage`**
  Include circular SVG progress ring with single `#liquid-glass` refraction rim on the timer bezel, large tabular countdown/scale delta (`+Xg` / `Total: Yg`), active `PourVisualizer`, 3-second pre-pour specular pulse synced to audio cue, Sound mute toggle, Pause/Resume, and Finish Brew / Stop Shot controls. Activate `useWakeLock` only while timer view is active/paused.

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/features/timer/__tests__/BrewModes.test.tsx` (expect PASS).

- [ ] **Step 5: Commit**
  `git add src/features/timer && git commit -m "feat: add high-contrast Dark Brew Mode timers and summaries"`

---

### Task 10: Drink Mixing Tab, Troubleshoot Sheet, Settings & App Routing

**Files:**
- Create: `src/features/mix/MixHomePage.tsx`, `src/features/mix/DrinkDetailPage.tsx`, `src/features/troubleshoot/TroubleshootSheet.tsx`, `src/features/settings/SettingsSheet.tsx`, `src/features/settings/ScienceSourcesModal.tsx`, `src/features/__tests__/AppFlows.test.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: all engines, store, hooks, Task 7–9 components.
- Produces: complete routed app (`HashRouter`: `/`, `/brew/:methodId`, `/brew/:methodId/timer`, `/mix`, `/mix/:drinkId`) with global `SettingsSheet`, `ScienceSourcesModal`, `TroubleshootSheet`, and `UndoToast`.

- [ ] **Step 1: Write failing integration tests in `src/features/__tests__/AppFlows.test.tsx`**
  Assert:
  - Flow A: Launch `/` -> `Japanese Iced V60` -> switch to `Ice Last` -> `Start Brew` -> live timer renders `Ice Last` prep banner.
  - Flow B: Open `Troubleshoot` -> expand `"Why?"` on `Too Sour / Acidic` (displays citation text) -> tap `-3 clicks` -> closes sheet, updates recipe & dial-in note, displays `UndoToast` -> tapping `Undo` restores prior grind.
  - Mix flow: Switch bottom nav to `Mix` -> open `Cafe Latte` -> toggle `Iced` -> `DrinkGlassVisualizer` updates -> check off layer in Build checklist -> `Reset Steps` clears checkmarks -> open Drink `Troubleshoot` -> apply `Diluent ratio +0.5` -> Undo restores.
  - Cortado displays only `8 oz` cup and `1 / 2` shots (hides `12 oz`, `16 oz`, `4 shots`).
  - Settings Gear pill opens `SettingsSheet`, switches grinder to `Comandante C40` (updates header pill), and opens `Science & Sources` listing all 6 peer-reviewed sources.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run src/features/__tests__/AppFlows.test.tsx` (expect FAIL).

- [ ] **Step 3: Implement Mix pages, Troubleshoot sheet, Settings sheet, Science modal, and wire `src/App.tsx`**
  Render Americano's direct `1:4.0–1:5.0` water ratio chip on `/mix/americano`, Reset button, optional `dial_in_note` pill, and Troubleshoot button on every `/mix/:drinkId`. Keep `SettingsSheet` and `UndoToast` mounted at app level with `Theme` synced to `document.documentElement.dataset.theme` (`system` listens to `prefers-color-scheme`).

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/features/__tests__/AppFlows.test.tsx` (expect PASS).

- [ ] **Step 5: Commit**
  `git add src/features src/App.tsx && git commit -m "feat: add Mix tab, Troubleshoot sheet, Settings, Science sources, and routing"`

---

### Task 11: Final Verification Gate, Offline PWA Audit & Live Playwright Responsive Check

**Files:**
- Modify: only files where verification uncovers a real defect.

**Interfaces:**
- Consumes: complete app from Tasks 1–10.
- Produces: verified production build, offline service worker manifest, passing test suite, and live desktop/mobile visual proof.

- [ ] **Step 1: Run full test suite, typecheck, and production build**
  Run: `npx vitest run; npx tsc --noEmit; npm run build`
  Expected: 0 failing tests, 0 TypeScript errors, clean Vite build emitting `dist/sw.js` and `dist/manifest.webmanifest`.

- [ ] **Step 2: Inspect PWA precache manifest**
  Verify `dist/sw.js` and `dist/manifest.webmanifest` exist and reference app shell JS/CSS/HTML/SVG assets (no external font or CDN blocking URLs).

- [ ] **Step 3: Live local Playwright verification across viewports & media states**
  Start `npx vite preview --port 4173` and verify via Playwright / browser subagent across `390x844`, `360x800`, and `1280x800`:
  - Zero console errors and zero horizontal overflow (`scrollWidth <= innerWidth`).
  - Whole cheatsheet readable on one `390x844` screen before scrolling.
  - Light Theme, Dark Theme, and Dark Brew Mode Liquid Glass frost visibly over warm ambient backdrop with crisp AA/AAA text contrast.
  - `prefers-reduced-motion: reduce` disables refraction/decorative loops while keeping timer progress; `prefers-reduced-transparency: reduce` swaps glass panels to solid legible fills.
  - Live interactive checks: Brew Home -> Iced V60 tweak -> Start Brew -> Finish Brew -> Troubleshoot `"Why?"` -> Apply -> Undo; Mix -> Iced Cafe Latte -> Build checklist -> DrinkGlassVisualizer updates.

- [ ] **Step 4: Fix any real defect found, re-verify affected check, and commit**
  Commit only if fixes were required. Stop preview server when finished.

---

## Self-Review Check (Completed)

1. **Spec coverage:** Sections 1–11 map cleanly to Tasks 1–11 (PWA offline + Capacitor boundary, Liquid Glass tokens + single-element `#liquid-glass` refraction + fallbacks, 6 peer-reviewed science foundations + `"Why?"` toggles + `"Science & Sources"` modal, 5 grinders with non-destructive switching, Hot/Iced V60 bloom/Pretty Numbers/templates/grind-shifted drawdown, Espresso Single/Double/Quad + Ristretto/Normale/Lungo/Turbo + exit restoration, all 6 drinks Shot/Cup Lock + small-format honest fill + anchored ice + overflow label + bounded `ratio_override`, custom SVG icons + animated pour & drink visualizers + `motion/react` 60fps micro-interactions + 3-tier reduced motion, Dark Brew Mode + WakeLock + Web Audio/haptics, Troubleshoot + Undo toast, Settings).
2. **Step scan:** Every task has exact files, signatures, test assertions, verify commands, and commit steps with zero TBD placeholders and no bloated code transcripts.
3. **Type consistency:** `FilterBrewPlan`, `DrinkBuildPlan`, `TroubleshootSymptom`, `TroubleshootFix`, `GrinderId`, `EspressoStyle` (`'turbo'` included), and `StorageAdapter` match across all tasks and spec Section 4.
4. **Review Focus:** All 5 edge cases are listed at the top and pinned to explicit tests in Tasks 2, 3, 4, and 6.
5. **Proportion:** Concise task plan focused on decisions, interfaces, and test proof — ready for execution.
