import { ArrowDown, ArrowUp, BedDouble, LogIn, LogOut, Pencil, X } from 'lucide-react';
import { Fragment, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { stopNumbersOfDay } from '../../../../components/Planner/stopNumbers';
import { legModeMenuItems, transitOnlyMenuItems } from '../../../../components/Planner/useLegModeActions';
import type { PluginDaySchedule } from '../../../../components/Plugins/PluginDaySchedule';
import { useContextMenu } from '../../../../components/shared/ContextMenu';
import type { RouteSegment } from '../../../../types';
import type { MergedItem } from '../../../../utils/dayMerge';
import MContextMenu from '../../../components/MContextMenu';
import type { MPlanTimelineProps } from '../MTripShell';
import type { RowDrag } from './MPlanTimelineRows';
import {
  ConnRow,
  HotelConnRow,
  NoteRow,
  PlaceRow,
  PlanScheduleRow,
  ReorderStack,
  TransitRow,
  TransportRow,
} from './MPlanTimelineRows';
import type { HotelChip, PlanRow } from './planTimelineModel';
import { GLASS_CHIP, useMPlanDayOpeners } from './useMPlanDayOpeners';
import { useMPlanDragReorder } from './useMPlanDragReorder';
import type { MPlanTimelineController } from './useMPlanTimeline';

/**
 * The day body both plan modes share: the five row types (place / manual
 * transport / auto-transit / note / connector), the accommodation bookend legs
 * above and below them, the plugin day-schedule contributions under their
 * anchors and the invalid-tour warning. The go-mode timeline page and one day
 * section of the edit-mode feed (MPlanFeedDay) both draw their rows through
 * this, so the two cannot drift on what a day's plan looks like.
 *
 * The headers around it, the up-next card and the per-mode action surfaces stay
 * with the modes: this file is the rows. The shared openings and glass chips
 * live beside it in useMPlanDayOpeners.
 */

/** Icon-coded like the demo, colour-tinted per the audit (green in / red out). */
function HotelChipIcon({ variant }: { variant: 'checkout' | 'checkin' | 'stay' }) {
  if (variant === 'checkout') return <LogOut size={12} strokeWidth={2.2} className="text-[color:var(--m-st-danger)]" />;
  if (variant === 'checkin')
    return <LogIn size={12} strokeWidth={2.2} className="text-[color:var(--m-st-confirmed)]" />;
  return <BedDouble size={12} strokeWidth={2.2} className="text-m-muted" />;
}

/** One stay chip of a day header: check-out / check-in / stay, opening the stay (#2210). */
export function StayChip({
  chip,
  onOpen,
  label,
}: {
  chip: HotelChip;
  onOpen: (chip: HotelChip) => void;
  label: string;
}) {
  return (
    <button type="button" onClick={() => onOpen(chip)} aria-label={label} className={`${GLASS_CHIP} gap-[5px] px-2.5`}>
      <HotelChipIcon variant={chip.variant} />
      {/* Its own direction, so a Latin name reads the right way in an Arabic header. */}
      <span dir="auto">{chip.name}</span>
      {chip.time && <span className="flex-none tabular-nums text-m-muted">{chip.time.slice(0, 5)}</span>}
    </button>
  );
}

export interface MPlanDayRowsProps {
  planner: MPlanTimelineProps['planner'];
  shell: MPlanTimelineProps['shell'];
  tl: MPlanTimelineController;
  /** The edit chrome on the rows: action circles, reorder stacks, tappable connectors. */
  editing: boolean;
  /**
   * Whether this surface's rows arm the long-press drag: the pager's live page,
   * or any expanded day of the feed. An inert surface still renders, but
   * nothing on it drags — which is what keeps a plain scroll a scroll.
   */
  dragActive: boolean;
  legMenu: ReturnType<typeof useContextMenu>;
  daySchedule: PluginDaySchedule;
  /** The go-mode pager locks itself while a drag is in flight; the feed has nothing to lock. */
  onDragging?: (dragging: boolean) => void;
}

export function MPlanDayRows({
  planner,
  shell,
  tl,
  editing,
  dragActive,
  legMenu,
  daySchedule,
  onDragging,
}: MPlanDayRowsProps) {
  const { t, trip, can } = planner;
  const day = tl.day;
  const dayId = day?.id ?? null;
  const canEditPlaces = can('place_edit', trip);
  const { openPlace } = useMPlanDayOpeners(planner, shell, tl);

  // The tap on a leg while editing: the mode menu of the stop that owns it, its
  // outgoing mode for a leg it leaves, its incoming mode for one it enters from a
  // booking or the morning hotel, as on the desktop. Public transit sits under the
  // road profiles (#2398). A leg no stop owns, a booking's arrival to the hotel, can
  // only have transit planned, and stays inert where that is not available.
  const legTap = (
    seg: RouteSegment,
    owner: { id: number; incoming: boolean } | null
  ): ((e: MouseEvent) => void) | undefined => {
    if (!editing) return undefined;
    const transitLeg = tl.transitLegFor(seg);
    const planTransit = transitLeg
      ? () => tl.planTransitLeg(transitLeg, owner && !owner.incoming ? owner.id : undefined)
      : undefined;
    if (owner) {
      const pick = (mode: string | null) =>
        owner.incoming ? tl.setIncomingLegMode(owner.id, mode) : tl.setLegMode(owner.id, mode);
      return (e) => legMenu.open(e, legModeMenuItems(tl.routeModeOptions, pick, t, planTransit));
    }
    return planTransit ? (e) => legMenu.open(e, transitOnlyMenuItems(planTransit, t)) : undefined;
  };
  const owned = (id: number | undefined, incoming: boolean) => (id != null ? { id, incoming } : null);

  // Plugin time contributions in the day plan (dayScheduleProvider hook) —
  // slotted under their anchor rows, same as the desktop sidebar.
  const dayScheduleFor = (anchor: 'assignment' | 'reservation', id: number) =>
    (dayId != null
      ? anchor === 'assignment'
        ? daySchedule.byAssignment[dayId]?.[id]
        : daySchedule.byReservation[dayId]?.[id]
      : undefined
    )?.map((si) => <PlanScheduleRow key={`${si.pluginId}:${si.id}`} item={si} />);

  // Long-press drag reordering (#1997) — the receiving half of utils/touchDragBridge.
  // Armed only where the surface is editable and live, so go-mode taps, map pans
  // and plain list scrolling keep the gesture.
  const dnd = useMPlanDragReorder({ merged: tl.merged, dayId, onMove: tl.moveRowTo, enabled: editing && dragActive });
  const draggingNow = dnd.draggingKey != null;
  useEffect(() => {
    onDragging?.(draggingNow);
  }, [onDragging, draggingNow]);

  const dragFor = (row: PlanRow): RowDrag | undefined => {
    const props = dnd.dragPropsFor(row);
    if (!props) return undefined;
    return { ...props, dragging: dnd.draggingKey === row.key, dropTarget: dnd.dropBeforeKey === row.key };
  };

  const [rowMenu, setRowMenu] = useState<{ key: string; open: boolean } | null>(null);

  const reorderOptionsFor = (item: MergedItem) => {
    const idx = tl.merged.indexOf(item);
    return {
      onUp: () => tl.moveRow(item, 'up'),
      onDown: () => tl.moveRow(item, 'down'),
      canUp: idx > 0,
      canDown: idx >= 0 && idx < tl.merged.length - 1,
    };
  };

  const reorderFor = (item: MergedItem): ReactNode => <ReorderStack {...reorderOptionsFor(item)} t={t} />;

  const menuRow = rowMenu
    ? tl.rows.find(
        (row): row is Extract<PlanRow, { kind: 'place' | 'transport' }> =>
          (row.kind === 'place' || row.kind === 'transport') && row.key === rowMenu.key
      )
    : undefined;
  const rowMenuActions = buildRowMenuActions(menuRow, canEditPlaces, reorderOptionsFor, tl, t);
  const rowMenuTitle = menuRow?.kind === 'place' ? menuRow.assignment.place?.name : menuRow?.res.title;

  const chrome = { editing, t, language: tl.language, timeFormat: tl.timeFormat };
  // The numbers the map's pins carry, beside each stop (#2584).
  const dayAssignments = dayId != null ? planner.assignments[String(dayId)] : undefined;
  const stopNumbers = useMemo(() => stopNumbersOfDay(dayAssignments || []), [dayAssignments]);

  return (
    <>
      <MContextMenu
        open={Boolean(editing && rowMenu?.open && menuRow)}
        title={rowMenuTitle || t('mobileNav.more')}
        actions={rowMenuActions}
        onClose={() => setRowMenu((current) => current && { ...current, open: false })}
      />
      {planner.toursEnabled && tl.rows.some((row) => row.kind === 'place' && row.invalidTour) && (
        <div role="status" className="border-b border-[color:var(--warning)] p-2 text-body text-[color:var(--warning)]">
          {t('tours.dayRoute.endpointUnknown')}
        </div>
      )}
      {tl.hotelLegs.top && (
        <HotelConnRow
          seg={tl.hotelLegs.top.seg}
          name={tl.hotelLegs.top.name}
          placement="top"
          onTap={legTap(tl.hotelLegs.top.seg, owned(tl.hotelLegs.top.assignmentId, true))}
        />
      )}
      {dayId != null &&
        daySchedule.byPosition[dayId]?.start.map((si) => <PlanScheduleRow key={`${si.pluginId}:${si.id}`} item={si} />)}

      {day &&
        tl.rows.map((row) => {
          switch (row.kind) {
            case 'place':
              return (
                <Fragment key={row.key}>
                  <PlaceRow
                    assignment={row.assignment}
                    stopNumber={stopNumbers.get(row.assignment.id)}
                    tour={
                      planner.toursEnabled
                        ? planner.tours.find((tour) => tour.place_id === row.assignment.place_id)
                        : undefined
                    }
                    fullPlace={tl.fullPlaceOf(row.assignment)}
                    linkedReservations={row.linkedReservations}
                    chrome={chrome}
                    drag={dragFor(row)}
                    onOpen={() => openPlace(row.assignment)}
                    onActions={() => setRowMenu({ key: row.key, open: true })}
                    overrun={planner.toursEnabled ? tl.tourOverrun(row.item) : null}
                  />
                  {dayScheduleFor('assignment', row.assignment.id)}
                </Fragment>
              );
            case 'transport':
              return (
                <Fragment key={row.key}>
                  <TransportRow
                    res={row.res}
                    dayId={day.id}
                    chrome={chrome}
                    onActions={tl.merged.length > 1 ? () => setRowMenu({ key: row.key, open: true }) : undefined}
                    drag={dragFor(row)}
                    onOpen={() => {
                      if (editing) tl.editTransport(row.res);
                      else shell.openSheet('transport', { reservationId: row.res.id, legIndex: row.res.__leg?.index });
                    }}
                  />
                  {dayScheduleFor('reservation', row.res.id)}
                </Fragment>
              );
            case 'transit':
              return (
                <Fragment key={row.key}>
                  <TransitRow
                    res={row.res}
                    transit={row.transit}
                    dayId={day.id}
                    open={tl.openTransitKeys.has(row.key)}
                    chrome={chrome}
                    reorder={reorderFor(row.item)}
                    drag={dragFor(row)}
                    onToggle={() => tl.toggleTransit(row.key)}
                    onOpenJourney={() => tl.openTransitJourney(row.res)}
                    late={tl.journeyLate(row.item)}
                  />
                  {dayScheduleFor('reservation', row.res.id)}
                </Fragment>
              );
            case 'note':
              return (
                <NoteRow
                  key={row.key}
                  note={row.note}
                  chrome={chrome}
                  reorder={reorderFor(row.item)}
                  drag={dragFor(row)}
                  onEdit={() => shell.openSheet('note', { dayId: day.id, note: row.note })}
                />
              );
            case 'conn':
              return (
                <ConnRow
                  key={row.key}
                  seg={row.seg}
                  onTap={legTap(
                    row.seg,
                    row.assignmentId != null ? owned(row.assignmentId, false) : owned(row.incomingAssignmentId, true)
                  )}
                />
              );
          }
        })}

      {dayId != null &&
        daySchedule.byPosition[dayId]?.end.map((si) => <PlanScheduleRow key={`${si.pluginId}:${si.id}`} item={si} />)}
      {tl.hotelLegs.bottom && (
        <HotelConnRow
          seg={tl.hotelLegs.bottom.seg}
          name={tl.hotelLegs.bottom.name}
          placement="bottom"
          onTap={legTap(tl.hotelLegs.bottom.seg, owned(tl.hotelLegs.bottom.assignmentId, false))}
        />
      )}
    </>
  );
}

function buildRowMenuActions(
  menuRow: Extract<PlanRow, { kind: 'place' | 'transport' }> | undefined,
  canEditPlaces: boolean,
  reorderOptionsFor: (item: MergedItem) => { onUp: () => void; onDown: () => void; canUp: boolean; canDown: boolean },
  tl: MPlanTimelineController,
  t: MPlanTimelineProps['planner']['t']
) {
  if (!menuRow) return [];
  const { canUp, canDown, onUp, onDown } = reorderOptionsFor(menuRow.item);
  const assignment = menuRow.kind === 'place' ? menuRow.assignment : undefined;
  return [
    ...(assignment && canEditPlaces
      ? [
          {
            key: 'edit',
            label: t('common.edit'),
            icon: <Pencil size={17} />,
            onClick: () => tl.editAssignment(assignment),
          },
        ]
      : []),
    ...(canUp ? [{ key: 'up', label: t('dayplan.moveUp'), icon: <ArrowUp size={17} />, onClick: onUp }] : []),
    ...(canDown ? [{ key: 'down', label: t('dayplan.moveDown'), icon: <ArrowDown size={17} />, onClick: onDown }] : []),
    ...(assignment
      ? [
          {
            key: 'delete',
            label: t('planner.removeFromDay'),
            icon: <X size={17} />,
            onClick: () => tl.removeAssignment(assignment),
          },
        ]
      : []),
  ];
}
