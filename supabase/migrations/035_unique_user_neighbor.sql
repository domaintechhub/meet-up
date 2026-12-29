-- 035_unique_user_neighbor: prevent duplicate neighbor rows
-- Add unique constraint on user_id so a user can only have one neighbor record

DO \$\$\$;
DECLARE
  idx_count INTEGER;
BEGIN
  -- Check if unique index already exists
  SELECT count(*) INTO idx_count FROM pg_index WHERE indexname = 'neighbors_user_id_key';
  
  IF idx_count = 0 THEN
    -- Add unique index on user_id (one neighbor per user)
    CREATE UNIQUE INDEX neighbors_user_id_key ON public.neighbors(user_id);
    RAISE NOTICE 'Created unique index neighbors_user_id_key';
  ELSE
    RAISE NOTICE 'Unique index neighbors_user_id_key already exists';
  END IF;
END \$\$\$;
