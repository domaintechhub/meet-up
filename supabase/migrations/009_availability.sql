-- ============================================================================
-- Migration 009: Flexible & Recurring Availability for Neighbor Cards
-- Supports multi-slot builder (up to 7 slots), recurrence (this_week, weekly,
-- biweekly), day-parts, durations, "Flexible, ask me", and explicit timezone.
-- ============================================================================

ALTER TABLE public.neighbors
  ADD COLUMN IF NOT EXISTS availability JSONB NOT NULL
    DEFAULT '{"mode":"slots","recurrence":"this_week","timezone":"Africa/Nairobi","slots":[]}'::jsonb;

ALTER TABLE public.neighbors
  DROP CONSTRAINT IF EXISTS chk_neighbors_availability_slots_max;

ALTER TABLE public.neighbors
  ADD CONSTRAINT chk_neighbors_availability_slots_max CHECK (
    jsonb_typeof(availability) = 'object'
    AND COALESCE(availability->>'mode', 'slots') IN ('slots', 'flexible')
    AND COALESCE(availability->>'recurrence', 'this_week') IN ('this_week', 'weekly', 'biweekly')
    AND jsonb_array_length(COALESCE(availability->'slots', '[]'::jsonb)) <= 7
  );

-- Backfill existing neighbor rows cleanly from open_times / next_time_iso
UPDATE public.neighbors
SET availability = jsonb_build_object(
  'mode', CASE WHEN status_label = 'Flexible' OR next_time = 'Flexible, ask me' THEN 'flexible' ELSE 'slots' END,
  'recurrence', 'this_week',
  'timezone', 'Africa/Nairobi',
  'slots', COALESCE(open_times, '[]'::jsonb)
)
WHERE availability IS NULL
   OR jsonb_array_length(COALESCE(availability->'slots', '[]'::jsonb)) = 0;

CREATE OR REPLACE FUNCTION public.sync_neighbor_availability()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_mode TEXT;
  v_first_slot JSONB;
  v_first_iso TEXT;
BEGIN
  IF NEW.availability IS NULL OR jsonb_typeof(NEW.availability) <> 'object' THEN
    NEW.availability := '{"mode":"slots","recurrence":"this_week","timezone":"Africa/Nairobi","slots":[]}'::jsonb;
  END IF;

  v_mode := COALESCE(NEW.availability->>'mode', 'slots');
  IF v_mode = 'flexible' THEN
    NEW.next_time := 'Flexible, ask me';
    NEW.status_label := 'Flexible';
    NEW.free_today := FALSE;
    IF COALESCE(NEW.next_time_iso, '') = '' THEN
      NEW.next_time_iso := (NOW() + INTERVAL '7 days')::text;
    END IF;
    RETURN NEW;
  END IF;

  IF jsonb_array_length(COALESCE(NEW.availability->'slots', '[]'::jsonb)) > 0 THEN
    v_first_slot := (NEW.availability->'slots')->0;
    v_first_iso := v_first_slot->>'iso';
    IF COALESCE(v_first_iso, '') <> '' THEN
      NEW.next_time_iso := v_first_iso;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_neighbors_sync_availability ON public.neighbors;
CREATE TRIGGER trg_neighbors_sync_availability
  BEFORE INSERT OR UPDATE OF availability, next_time_iso, next_time ON public.neighbors
  FOR EACH ROW EXECUTE FUNCTION public.sync_neighbor_availability();
