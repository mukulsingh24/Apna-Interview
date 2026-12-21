BEGIN;
SET LOCAL lock_timeout = '5s';

-- Only the backend connects to Postgres. It checks Firebase IDs before using
-- Prisma as the table owner. No client-facing RLS policies are intended.
ALTER TABLE public."Profile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ResumeAnalysis" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."JobMatchAnalysis" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."InterviewSession" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."JobApplication" ENABLE ROW LEVEL SECURITY;
-- Prisma's shadow database may not contain its migration history.
ALTER TABLE IF EXISTS public._prisma_migrations ENABLE ROW LEVEL SECURITY;

-- RLS does not cover sequences or TRUNCATE. Remove the Supabase client
-- grants as well, skipping roles absent on standalone PostgreSQL.
DO $$
DECLARE
    client_role name;
BEGIN
    FOR client_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
    LOOP
        EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE
            public."Profile", public."ResumeAnalysis", public."JobMatchAnalysis",
            public."InterviewSession", public."JobApplication" FROM %I', client_role);
        EXECUTE format('REVOKE ALL PRIVILEGES ON SEQUENCE
            public."Profile_id_seq", public."ResumeAnalysis_id_seq", public."JobMatchAnalysis_id_seq",
            public."InterviewSession_id_seq", public."JobApplication_id_seq" FROM %I', client_role);
        IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
            EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public._prisma_migrations FROM %I', client_role);
        END IF;
    END LOOP;
END $$;
COMMIT;
