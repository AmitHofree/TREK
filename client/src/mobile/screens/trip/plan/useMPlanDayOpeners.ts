import { useCallback, useState } from 'react';
import { useSettingsStore } from '../../../../store/settingsStore';
import type { Assignment } from '../../../../types';
import type { MPlanTimelineProps } from '../MTripShell';
import { openRouteTarget } from './openRouteTarget';
import type { HotelChip } from './planTimelineModel';
import type { MPlanTimelineController } from './useMPlanTimeline';

/**
 * The non-component half of the chrome both plan modes share (MPlanDayRows and
 * its callers): the glass chip constants the day headers draw with, the day's
 * tappable openings, and the plan's one Maps action. Kept out of the component
 * files so those export nothing but components.
 */

const GLASS_PILL = 'rounded-full border border-[color:var(--m-gbr)] bg-[color:var(--m-glass)]';
/** A tappable pill in the same glass, 28px tall, for a label. */
export const GLASS_CHIP = `relative flex h-7 flex-none items-center whitespace-nowrap font-geist text-[length:calc(11px*var(--fs-scale-caption,1))] font-semibold text-m-ink transition-transform active:scale-95 ${GLASS_PILL}`;

/**
 * The day's tappable openings, shared by both modes: a place row (and the
 * go-mode up-next card), a stay chip, and the label that names one for
 * assistive tech.
 */
export function useMPlanDayOpeners(
  planner: MPlanTimelineProps['planner'],
  shell: MPlanTimelineProps['shell'],
  tl: MPlanTimelineController
) {
  const { t, trip, can } = planner;
  const canEdit = can('day_edit', trip);

  // Selecting the place is enough — the place inspector sheet opens off the
  // planner's selection, same contract as map marker taps.
  const openPlace = (assignment: Assignment) => {
    planner.handlePlaceClick(assignment.place?.id ?? null, assignment.id);
  };

  // A stay chip shows the stay before anything can be changed, as on the
  // desktop: its booking's overview (dates, nights, status, Edit) where one is
  // booked, else the hotel's place. Only a stay with neither opens the editor
  // for members who may edit days, or the day sheet, so the chip never goes
  // dead (#2210).
  const openStay = (chip: HotelChip) => {
    const day = tl.day;
    if (!day) return;
    const booking = planner.reservations.find(
      (r) => r.accommodation_id != null && String(r.accommodation_id) === String(chip.accId)
    );
    if (booking) shell.openSheet('transport', { reservationId: booking.id });
    else if (chip.placeId != null) planner.handlePlaceClick(chip.placeId);
    else if (canEdit) shell.openSheet('accommodation', { dayId: day.id, accId: chip.accId, from: 'timeline' });
    else shell.openSheet('day', { dayId: day.id });
  };

  // The icon alone tells check-out from check-in; the accessible name says it.
  const stayLabel = (chip: HotelChip) => {
    const kind =
      chip.variant === 'checkin'
        ? t('day.checkIn')
        : chip.variant === 'checkout'
          ? t('day.checkOut')
          : t('mobileTrip.stay');
    return `${kind} · ${chip.name}${chip.time ? ` · ${chip.time.slice(0, 5)}` : ''}`;
  };

  return { openPlace, openStay, stayLabel };
}

/**
 * The plan's one Maps action (#2423): the preferred app opens straight away,
 * otherwise the caller's sheet (MRouteAppsSheet) asks which app gets the day.
 */
export function useMPlanMapsAction(tl: MPlanTimelineController) {
  const [open, setOpen] = useState(false);
  const preferredNavApp = useSettingsStore((s) => s.settings.preferred_nav_app);
  const openMaps = useCallback(() => {
    const preferred = preferredNavApp ? tl.routeTargets.find((target) => target.id === preferredNavApp) : undefined;
    if (preferred) openRouteTarget(preferred);
    else setOpen(true);
  }, [preferredNavApp, tl.routeTargets]);
  return { openMaps, mapsOpen: open, closeMaps: useCallback(() => setOpen(false), []) };
}
