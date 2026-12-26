-- Lower neighbor bio minimum length from 20 to 8 characters to match app validation.
ALTER TABLE public.neighbors
  DROP CONSTRAINT IF EXISTS chk_neighbors_card_bio_len,
  DROP CONSTRAINT IF EXISTS chk_neighbors_full_bio_len;

ALTER TABLE public.neighbors
  ADD CONSTRAINT chk_neighbors_card_bio_len CHECK (char_length(btrim(card_bio)) BETWEEN 8 AND 300) NOT VALID,
  ADD CONSTRAINT chk_neighbors_full_bio_len CHECK (char_length(btrim(full_bio)) BETWEEN 8 AND 1200) NOT VALID;
