-- 021_block_test_data.sql
-- Reject inserts/updates that create test/seed/QA ids in production.
-- Staging/CI can opt in per-transaction: SET LOCAL app.allow_test_data = 'true';
-- Safe to re-run.

CREATE OR REPLACE FUNCTION public.reject_test_data_ids()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_id text;
  v_target text;
BEGIN
  IF current_setting('app.allow_test_data', true) = 'true' THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'neighbors' THEN
    v_id := NEW.id::text;
  ELSIF TG_TABLE_NAME = 'open_tables' THEN
    v_id := NEW.id::text;
  ELSIF TG_TABLE_NAME = 'meetup_requests' THEN
    v_id := NEW.id::text;
  ELSIF TG_TABLE_NAME = 'table_rsvps' THEN
    v_id := NEW.id::text;
    v_target := NEW.table_id::text;
  ELSIF TG_TABLE_NAME = 'reviews' THEN
    v_id := NEW.id::text;
    v_target := NEW.target_id::text;
  ELSIF TG_TABLE_NAME = 'favorites' THEN
    v_id := NEW.id::text;
    v_target := NEW.target_id::text;
  ELSE
    v_id := COALESCE(NEW.id::text, '');
  END IF;

  IF v_id LIKE 'qa-%' OR v_id LIKE 'seed-%' OR v_id LIKE 'test-%'
     OR v_target LIKE 'qa-%' OR v_target LIKE 'seed-%' OR v_target LIKE 'test-%' THEN
    RAISE EXCEPTION 'TEST_DATA_NOT_ALLOWED' USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

-- neighbors
DROP TRIGGER IF EXISTS trg_reject_test_data_neighbors ON public.neighbors;
CREATE TRIGGER trg_reject_test_data_neighbors
  BEFORE INSERT OR UPDATE ON public.neighbors
  FOR EACH ROW EXECUTE FUNCTION public.reject_test_data_ids();

-- open_tables
DROP TRIGGER IF EXISTS trg_reject_test_data_open_tables ON public.open_tables;
CREATE TRIGGER trg_reject_test_data_open_tables
  BEFORE INSERT OR UPDATE ON public.open_tables
  FOR EACH ROW EXECUTE FUNCTION public.reject_test_data_ids();

-- meetup_requests
DROP TRIGGER IF EXISTS trg_reject_test_data_meetup_requests ON public.meetup_requests;
CREATE TRIGGER trg_reject_test_data_meetup_requests
  BEFORE INSERT OR UPDATE ON public.meetup_requests
  FOR EACH ROW EXECUTE FUNCTION public.reject_test_data_ids();

-- table_rsvps
DROP TRIGGER IF EXISTS trg_reject_test_data_table_rsvps ON public.table_rsvps;
CREATE TRIGGER trg_reject_test_data_table_rsvps
  BEFORE INSERT OR UPDATE ON public.table_rsvps
  FOR EACH ROW EXECUTE FUNCTION public.reject_test_data_ids();

-- reviews
DROP TRIGGER IF EXISTS trg_reject_test_data_reviews ON public.reviews;
CREATE TRIGGER trg_reject_test_data_reviews
  BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.reject_test_data_ids();

-- favorites
DROP TRIGGER IF EXISTS trg_reject_test_data_favorites ON public.favorites;
CREATE TRIGGER trg_reject_test_data_favorites
  BEFORE INSERT OR UPDATE ON public.favorites
  FOR EACH ROW EXECUTE FUNCTION public.reject_test_data_ids();
