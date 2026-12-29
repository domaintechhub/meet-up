-- Allow neighbors.default_spot to be NULL when a user leaves preferred spot blank.
-- Previously the app synthesized fake values (e.g. neighborhood name) to satisfy NOT NULL.
ALTER TABLE public.neighbors
  ALTER COLUMN default_spot DROP NOT NULL;

ALTER TABLE public.neighbors
  DROP CONSTRAINT IF EXISTS chk_neighbors_default_spot_len;

ALTER TABLE public.neighbors
  ADD CONSTRAINT chk_neighbors_default_spot_len CHECK (
    default_spot IS NULL
    OR btrim(default_spot) = ''
    OR char_length(btrim(default_spot)) BETWEEN 2 AND 120
  ) NOT VALID;
