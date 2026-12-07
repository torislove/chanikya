-- 0001: required extensions.
-- PostGIS for radius/polygon search, pgcrypto for gen_random_uuid() and hashing.

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
