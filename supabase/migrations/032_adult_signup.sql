-- Adult-only account signup (18+).
--
-- The signup form collects a date of birth and passes it as auth metadata
-- (`birth_date`, YYYY-MM-DD). This trigger enforces the same rule at the
-- database boundary so direct Auth API signups cannot bypass the UI check.
--
-- Existing auth.users rows are untouched (BEFORE INSERT only). Server-side
-- scripts that create auth users (seed-demo, test-db) provide adult metadata.

CREATE OR REPLACE FUNCTION public.enforce_adult_account_signup()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  birth_date_text text;
  birth_date date;
BEGIN
  birth_date_text := btrim(coalesce(NEW.raw_user_meta_data ->> 'birth_date', ''));

  IF birth_date_text = '' THEN
    RAISE EXCEPTION 'Date of birth is required to create an account.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF birth_date_text !~ '^\d{4}-\d{2}-\d{2}$' THEN
    RAISE EXCEPTION 'Date of birth must use YYYY-MM-DD.'
      USING ERRCODE = 'check_violation';
  END IF;

  BEGIN
    birth_date := to_date(birth_date_text, 'YYYY-MM-DD');
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'Date of birth is invalid.'
      USING ERRCODE = 'check_violation';
  END;

  IF to_char(birth_date, 'YYYY-MM-DD') <> birth_date_text THEN
    RAISE EXCEPTION 'Date of birth is invalid.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF birth_date < DATE '1900-01-01' OR birth_date > CURRENT_DATE THEN
    RAISE EXCEPTION 'Date of birth is invalid.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF birth_date > (CURRENT_DATE - INTERVAL '18 years')::date THEN
    RAISE EXCEPTION 'You must be 18 or older to create an account.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_adult_account_signup() FROM PUBLIC;

DROP TRIGGER IF EXISTS enforce_adult_account_signup ON auth.users;
CREATE TRIGGER enforce_adult_account_signup
  BEFORE INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_adult_account_signup();
