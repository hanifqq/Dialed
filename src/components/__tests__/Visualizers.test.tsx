import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DrinkGlassVisualizer } from '../icons/DrinkGlassVisualizer';
import { PourVisualizer, type PourTechniqueVisual } from '../icons/PourVisualizer';
import { GlassCard } from '../ui/GlassCard';
import { GlassSheet } from '../ui/GlassSheet';
import { SegmentedPill } from '../ui/SegmentedPill';
import { UndoToast } from '../ui/UndoToast';
import { AppShell } from '../layout/AppShell';
import type { ComputedDrinkLayer } from '../../engine/drinkCalculator';

function mockMatchMedia(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? matches : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('Visualizers and UI primitives', () => {
  beforeEach(() => {
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('DrinkGlassVisualizer renders data-ingredient layers, applies scaleY transform, and reports 30% full', () => {
    const layers: ComputedDrinkLayer[] = [
      {
        id: 'espresso',
        label: 'Double Espresso',
        ingredient: 'espresso',
        amountG: 36,
        cumulativeG: 36,
        proportion: 0.5,
        note: 'Pull double shot',
      },
      {
        id: 'milk',
        label: 'Warm Milk',
        ingredient: 'milk',
        amountG: 36,
        cumulativeG: 72,
        proportion: 0.5,
        note: 'Equal warm milk',
      },
    ];

    const { container } = render(
      <DrinkGlassVisualizer layers={layers} cupFillPct={30} mode="hot" />,
    );

    const glass = screen.getByRole('img', { name: /30% full/i });
    expect(glass).toBeInTheDocument();

    const espressoLayer = container.querySelector('[data-ingredient="espresso"]');
    const milkLayer = container.querySelector('[data-ingredient="milk"]');
    expect(espressoLayer).not.toBeNull();
    expect(milkLayer).not.toBeNull();

    const espressoTransform = (espressoLayer as HTMLElement | SVGElement).style.transform;
    const milkTransform = (milkLayer as HTMLElement | SVGElement).style.transform;
    expect(espressoTransform).toContain('scaleY');
    expect(milkTransform).toContain('scaleY');
  });

  test('PourVisualizer renders distinct accessible labels for all 6 techniques and sets data-reduced-motion when reduced', () => {
    const techniques: PourTechniqueVisual[] = [
      'bloom',
      'spiral',
      'concentric',
      'center',
      'swirl',
      'flash_chill',
    ];

    const labels = new Set<string>();
    for (const technique of techniques) {
      const { unmount } = render(<PourVisualizer technique={technique} active />);
      const visual = screen.getByRole('img');
      const label = visual.getAttribute('aria-label') ?? '';
      expect(label.trim().length).toBeGreaterThan(0);
      expect(visual).toHaveAttribute('data-reduced-motion', 'false');
      labels.add(label);
      unmount();
    }
    expect(labels.size).toBe(6);

    mockMatchMedia(true);
    render(<PourVisualizer technique="bloom" active />);
    expect(screen.getByRole('img')).toHaveAttribute('data-reduced-motion', 'true');
  });

  test('SegmentedPill fires onChange on click and sets aria-selected="true" on active option', () => {
    const handleChange = vi.fn();
    render(
      <SegmentedPill
        layoutId="pour-count"
        ariaLabel="Pour count"
        value="4"
        onChange={handleChange}
        options={[
          { value: '3', label: '3p' },
          { value: '4', label: '4p' },
          { value: '5', label: '5p' },
        ]}
      />,
    );

    const activeTab = screen.getByRole('tab', { name: '4p' });
    const firstTab = screen.getByRole('tab', { name: '3p' });
    const targetTab = screen.getByRole('tab', { name: '5p' });
    expect(activeTab).toHaveAttribute('aria-selected', 'true');
    expect(activeTab).toHaveAttribute('tabindex', '0');
    expect(firstTab).toHaveAttribute('tabindex', '-1');
    expect(targetTab).toHaveAttribute('aria-selected', 'false');
    expect(targetTab).toHaveAttribute('tabindex', '-1');

    fireEvent.click(targetTab);
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith('5');
  });

  test('UndoToast renders summary and Undo button, invokes onUndo on click, and auto-dismisses after 5s', () => {
    vi.useFakeTimers();
    const onUndo = vi.fn();
    const onDismiss = vi.fn();
    render(
      <UndoToast
        toast={{ id: 1, summary: 'Too sour -> Grind -3 clicks' }}
        onUndo={onUndo}
        onDismiss={onDismiss}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Too sour -> Grind -3 clicks');
    const undoBtn = screen.getByRole('button', { name: 'Undo' });
    fireEvent.click(undoBtn);
    expect(onUndo).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(5000);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('GlassSheet renders modal dialog when open and closes on Escape or close button', () => {
    const onClose = vi.fn();
    render(
      <GlassSheet open title="Adjust Dose" onClose={onClose}>
        <p>Dose controls</p>
      </GlassSheet>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Adjust Dose' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  test('GlassCard renders interactive button when clickable and AppShell mounts single liquid-glass filter + nav', () => {
    const onClick = vi.fn();
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppShell showNav title="Dialed">
          <GlassCard interactive refract onClick={onClick}>
            <span>Hot V60</span>
          </GlassCard>
        </AppShell>
      </MemoryRouter>,
    );

    expect(container.querySelectorAll('#liquid-glass')).toHaveLength(1);
    expect(container.querySelectorAll('filter#liquid-glass animate')).toHaveLength(1);

    const cardButton = screen.getByRole('button', { name: /Hot V60/i });
    const sheenLayer = container.querySelector('.liquid-refract');
    expect(cardButton.classList.contains('liquid-refract')).toBe(false);
    expect(sheenLayer).not.toBeNull();
    expect(sheenLayer?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(sheenLayer?.contains(screen.getByText('Hot V60'))).toBe(false);

    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Brew' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mix' })).toBeInTheDocument();

    fireEvent.click(cardButton);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('DrinkGlassVisualizer keeps ice cube facets un-squashed outside the scaleY liquid group', () => {
    const icedLayers: ComputedDrinkLayer[] = [
      {
        id: 'ice',
        label: 'Ice',
        ingredient: 'ice',
        amountG: 100,
        cumulativeG: 100,
        proportion: 0.4,
        note: 'Add ice first',
      },
      {
        id: 'espresso',
        label: 'Espresso',
        ingredient: 'espresso',
        amountG: 36,
        cumulativeG: 136,
        proportion: 0.6,
        note: 'Pour over milk',
      },
    ];

    const { container } = render(
      <DrinkGlassVisualizer layers={icedLayers} cupFillPct={75} mode="iced" />,
    );

    const iceBand = container.querySelector('[data-ingredient="ice"]');
    const iceFacets = container.querySelector('[data-ice-facets="true"]') as SVGElement | null;
    expect(iceBand).not.toBeNull();
    expect(iceFacets).not.toBeNull();
    expect(iceBand?.contains(iceFacets as Node)).toBe(false);
    expect(iceFacets?.style.transform ?? '').not.toContain('scaleY');
    expect((iceBand as SVGElement).style.transform).toContain('scaleY');
    expect(iceFacets?.querySelectorAll('rect').length).toBeGreaterThanOrEqual(3);
  });

  test('GlassSheet keeps focus on child input across parent re-renders with fresh inline onClose and traps Tab', () => {
    const { rerender } = render(
      <GlassSheet open title="Adjust Dose" onClose={() => {}}>
        <input aria-label="Dose slider" type="range" min={10} max={60} defaultValue={18} />
      </GlassSheet>,
    );

    const slider = screen.getByLabelText('Dose slider');
    const closeBtn = screen.getByRole('button', { name: 'Close' });
    slider.focus();
    expect(document.activeElement).toBe(slider);

    rerender(
      <GlassSheet open title="Adjust Dose" onClose={() => {}}>
        <input aria-label="Dose slider" type="range" min={10} max={60} defaultValue={19} />
      </GlassSheet>,
    );
    expect(document.activeElement).toBe(slider);

    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(slider);
  });
});
