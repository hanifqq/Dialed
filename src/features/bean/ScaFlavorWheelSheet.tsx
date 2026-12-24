import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { CloseIcon } from '../../components/icons/CoffeeIcons';
import { GlassSheet } from '../../components/ui/GlassSheet';
import {
  getDescriptorsByFamily,
  getDescriptorsBySubcategory,
  getScaDescriptorById,
  getScaFamilyById,
  getSubcategoriesByFamily,
  SCA_FAMILIES,
  searchScaNotes,
  type ScaFamilyId,
} from '../../engine/scaFlavorWheel';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useTranslation } from '../../i18n/useTranslation';

export interface ScaFlavorWheelSheetProps {
  open: boolean;
  mode: 'bag' | 'tasting';
  selectedIds: string[];
  onSave: (ids: string[]) => void;
  onClose: () => void;
}

const MAX_SELECTED = 6;
const WHEEL_SIZE = 200;
const WHEEL_CENTER = 100;
const INNER_RADIUS = 50;
const OUTER_RADIUS = 92;
const WEDGE_GAP_DEG = 2;

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: Number((cx + radius * Math.cos(rad)).toFixed(2)),
    y: Number((cy + radius * Math.sin(rad)).toFixed(2)),
  };
}

function buildWedgePath(index: number, total: number): string {
  const slotDeg = 360 / total;
  const startDeg = index * slotDeg - 90 + WEDGE_GAP_DEG / 2;
  const endDeg = (index + 1) * slotDeg - 90 - WEDGE_GAP_DEG / 2;

  const p1 = polarToCartesian(WHEEL_CENTER, WHEEL_CENTER, OUTER_RADIUS, startDeg);
  const p2 = polarToCartesian(WHEEL_CENTER, WHEEL_CENTER, OUTER_RADIUS, endDeg);
  const p3 = polarToCartesian(WHEEL_CENTER, WHEEL_CENTER, INNER_RADIUS, endDeg);
  const p4 = polarToCartesian(WHEEL_CENTER, WHEEL_CENTER, INNER_RADIUS, startDeg);

  return [
    `M ${p1.x} ${p1.y}`,
    `A ${OUTER_RADIUS} ${OUTER_RADIUS} 0 0 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${INNER_RADIUS} ${INNER_RADIUS} 0 0 0 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ');
}

const WEDGE_PATHS = SCA_FAMILIES.map((_, index) => buildWedgePath(index, SCA_FAMILIES.length));

export function ScaFlavorWheelSheet({
  open,
  mode,
  selectedIds,
  onSave,
  onClose,
}: ScaFlavorWheelSheetProps) {
  const { lang, t } = useTranslation();
  const reduced = useReducedMotion();
  const searchInputId = useId();

  const [draftIds, setDraftIds] = useState<string[]>(() => selectedIds.slice(0, MAX_SELECTED));
  const [activeFamilyId, setActiveFamilyId] = useState<ScaFamilyId>('fruity');
  const [activeSubcategoryId, setActiveSubcategoryId] = useState<string>('all');
  const [search, setSearch] = useState('');

  const wasOpenRef = useRef(false);
  const wedgeRefs = useRef<(SVGPathElement | null)[]>([]);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setDraftIds(Array.from(new Set(selectedIds)).slice(0, MAX_SELECTED));
      setSearch('');
      setActiveFamilyId('fruity');
      setActiveSubcategoryId('all');
    }
    wasOpenRef.current = open;
  }, [open, selectedIds]);

  const activeFamily = useMemo(
    () => getScaFamilyById(activeFamilyId) ?? SCA_FAMILIES[0],
    [activeFamilyId],
  );

  const subcategories = useMemo(
    () => getSubcategoriesByFamily(activeFamilyId),
    [activeFamilyId],
  );

  const familyDescriptors = useMemo(
    () => getDescriptorsByFamily(activeFamilyId),
    [activeFamilyId],
  );

  const isSearching = search.trim().length > 0;

  const visibleDescriptors = useMemo(() => {
    if (isSearching) {
      return searchScaNotes(search);
    }
    if (activeSubcategoryId === 'all') {
      return familyDescriptors;
    }
    return getDescriptorsBySubcategory(activeSubcategoryId);
  }, [isSearching, search, activeSubcategoryId, familyDescriptors]);

  const selectFamily = (familyId: ScaFamilyId) => {
    setActiveFamilyId(familyId);
    setActiveSubcategoryId('all');
  };

  const handleWedgeKeyDown = (event: KeyboardEvent<SVGPathElement>, index: number) => {
    const total = SCA_FAMILIES.length;
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % total;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + total) % total;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = total - 1;
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      selectFamily(SCA_FAMILIES[index].id);
      return;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      selectFamily(SCA_FAMILIES[nextIndex].id);
      wedgeRefs.current[nextIndex]?.focus();
    }
  };

  const toggleDescriptor = (id: string) => {
    setDraftIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= MAX_SELECTED) {
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleSave = () => {
    onSave(draftIds);
    onClose();
  };

  const title = mode === 'bag' ? t('sca.titleBag') : t('sca.titleTasting');
  const activeFamilyLabel = lang === 'id' ? activeFamily.labelId : activeFamily.label;

  return (
    <GlassSheet open={open} title={title} onClose={onClose}>
      <div className="space-y-4">
        <div className="relative mx-auto h-[200px] w-[200px] rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-[var(--accent)]">
          <svg
            width={WHEEL_SIZE}
            height={WHEEL_SIZE}
            viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
            role="radiogroup"
            aria-label={t('sca.wheelAriaLabel')}
            className="block select-none overflow-visible"
          >
            {SCA_FAMILIES.map((family, index) => {
              const isActive = family.id === activeFamilyId;
              const familyLabel = lang === 'id' ? family.labelId : family.label;
              return (
                <path
                  key={family.id}
                  ref={(el) => {
                    wedgeRefs.current[index] = el;
                  }}
                  d={WEDGE_PATHS[index]}
                  fill={family.color}
                  fillOpacity={isActive ? 1 : 0.92}
                  stroke={isActive ? 'var(--ink-primary)' : 'var(--specular-rim)'}
                  strokeWidth={isActive ? 2 : 1}
                  role="radio"
                  aria-checked={isActive}
                  aria-label={familyLabel}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => selectFamily(family.id)}
                  onKeyDown={(e) => handleWedgeKeyDown(e, index)}
                  className="cursor-pointer outline-none focus-visible:stroke-[var(--accent)] focus-visible:stroke-[2.5]"
                  style={{
                    transform: isActive && !reduced ? 'scale(1.04)' : 'scale(1)',
                    transformOrigin: `${WHEEL_CENTER}px ${WHEEL_CENTER}px`,
                    transformBox: 'view-box',
                    transition: reduced
                      ? 'none'
                      : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1), fill-opacity 160ms ease',
                  }}
                />
              );
            })}
          </svg>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-14 text-center"
          >
            <span
              className="mb-1 h-2 w-2 rounded-full"
              style={{ backgroundColor: activeFamily.color }}
            />
            <span className="text-xs font-semibold leading-tight text-[var(--ink-primary)]">
              {activeFamilyLabel}
            </span>
            <span className="mt-0.5 text-[11px] tabular-nums text-[var(--ink-secondary)]">
              {t('sca.descriptorsCount', { count: familyDescriptors.length })}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={searchInputId} className="sr-only">
              {t('sca.searchPlaceholder')}
            </label>
            <span className="text-xs font-semibold tabular-nums text-[var(--ink-secondary)]">
              {t('sca.selectedCount', { count: draftIds.length })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              id={searchInputId}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('sca.searchPlaceholder')}
              className="min-h-[44px] flex-1 rounded-xl border border-[var(--specular-rim)] bg-[var(--glass-card-fill)] px-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            />
            {isSearching && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[var(--specular-rim)] px-3 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                {t('common.clear')}
              </button>
            )}
          </div>
        </div>

        {!isSearching && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              aria-pressed={activeSubcategoryId === 'all'}
              onClick={() => setActiveSubcategoryId('all')}
              className={`min-h-[44px] min-w-[44px] shrink-0 rounded-xl border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                activeSubcategoryId === 'all'
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-white [[data-theme="dark"]_&]:text-[#0F0D0B] [[data-theme="brew"]_&]:text-[#080706]'
                  : 'border-[var(--specular-rim)] bg-[var(--glass-card-fill)] text-[var(--ink-primary)] hover:bg-[var(--accent-soft)]'
              }`}
            >
              {t('sca.allSubcategories')}
            </button>
            {subcategories.map((sub) => {
              const active = activeSubcategoryId === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveSubcategoryId(sub.id)}
                  className={`min-h-[44px] min-w-[44px] shrink-0 rounded-xl border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white [[data-theme="dark"]_&]:text-[#0F0D0B] [[data-theme="brew"]_&]:text-[#080706]'
                      : 'border-[var(--specular-rim)] bg-[var(--glass-card-fill)] text-[var(--ink-primary)] hover:bg-[var(--accent-soft)]'
                  }`}
                >
                  {lang === 'id' ? sub.labelId : sub.label}
                </button>
              );
            })}
          </div>
        )}

        {visibleDescriptors.length === 0 ? (
          <p className="rounded-xl border border-[var(--specular-rim)] bg-[var(--glass-card-fill)] p-3 text-center text-xs text-[var(--ink-secondary)]">
            {t('sca.noMatches')}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {visibleDescriptors.map((desc) => {
              const isSelected = draftIds.includes(desc.id);
              const disabled = !isSelected && draftIds.length >= MAX_SELECTED;
              const family = getScaFamilyById(desc.familyId);
              const showEnSubtitle = lang === 'id' && desc.labelId !== desc.label;

              return (
                <button
                  key={desc.id}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={disabled}
                  onClick={() => toggleDescriptor(desc.id)}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-xl border px-3 py-1.5 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                      : 'border-[var(--specular-rim)] bg-[var(--glass-card-fill)] text-[var(--ink-primary)] hover:bg-[var(--accent-soft)]'
                  } disabled:opacity-45`}
                >
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: family?.color ?? 'var(--accent)' }}
                  />
                  <span className="flex flex-col leading-tight">
                    <span>{lang === 'id' ? desc.labelId : desc.label}</span>
                    {showEnSubtitle && (
                      <span className="text-[11px] font-normal text-[var(--ink-secondary)]">
                        {desc.label}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {draftIds.length > 0 && (
          <div
            aria-label={t('sca.selectedCount', { count: draftIds.length })}
            className="flex flex-wrap gap-2 rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-card-fill)] p-2.5"
          >
            {draftIds.map((id) => {
              const desc = getScaDescriptorById(id);
              if (!desc) return null;
              const family = getScaFamilyById(desc.familyId);
              const label = lang === 'id' ? desc.labelId : desc.label;
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={t('sca.removeNote', { note: label })}
                  onClick={() => toggleDescriptor(id)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: family?.color ?? 'var(--accent)' }}
                  />
                  <span>{label}</span>
                  <CloseIcon size={14} className="text-[var(--ink-secondary)]" />
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={handleSave}
          className="min-h-[44px] min-w-[44px] w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95 [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          {t('common.done')}
        </button>
      </div>
    </GlassSheet>
  );
}
