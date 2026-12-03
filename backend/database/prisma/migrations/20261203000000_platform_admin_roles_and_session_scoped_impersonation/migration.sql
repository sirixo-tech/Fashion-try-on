-- Retire the duplicate Support Admin role. Existing Support Admin assignments
-- belonged to demo accounts and are removed rather than elevated to Admin.
DELETE FROM "platform_role_assignments"
WHERE "role" = 'SELFX_SUPPORT_ADMIN';

DELETE FROM "platform_user_roles" AS assignment
USING "platform_roles" AS role
WHERE assignment."role_id" = role."id"
  AND role."system_code" = 'platform-support-admin';

DELETE FROM "platform_roles"
WHERE "system_code" = 'platform-support-admin';

UPDATE "platform_roles"
SET "system_code" = 'platform-admin',
    "name" = 'Admin',
    "description" = 'Broad SelfX platform operations except Superadmin-only access control and suspension authorities.'
WHERE "system_code" = 'platform-staff-admin';

CREATE TYPE "PlatformRole_new" AS ENUM ('SELFX_ADMIN', 'SELFX_SUPER_ADMIN');

ALTER TABLE "platform_role_assignments"
  ALTER COLUMN "role" TYPE "PlatformRole_new"
  USING (
    CASE "role"::text
      WHEN 'SELFX_STAFF_ADMIN' THEN 'SELFX_ADMIN'
      WHEN 'SELFX_SUPER_ADMIN' THEN 'SELFX_SUPER_ADMIN'
    END
  )::"PlatformRole_new";

DROP TYPE "PlatformRole";
ALTER TYPE "PlatformRole_new" RENAME TO "PlatformRole";

-- Historical duplicate-per-actor indexing incorrectly coupled separate browser
-- logins. Retain at most one current Store context per authenticated login.
DROP INDEX IF EXISTS "impersonation_sessions_one_active_actor";

WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY actor_user_session_id ORDER BY started_at DESC, id DESC
  ) AS position
  FROM "impersonation_sessions"
  WHERE status = 'ACTIVE'
    AND ended_at IS NULL
    AND actor_user_session_id IS NOT NULL
)
UPDATE "impersonation_sessions" AS session
SET status = 'ENDED', ended_at = NOW()
FROM ranked
WHERE session.id = ranked.id AND ranked.position > 1;

UPDATE "impersonation_sessions"
SET status = 'EXPIRED', ended_at = NOW()
WHERE status = 'ACTIVE'
  AND ended_at IS NULL
  AND actor_user_session_id IS NULL;

CREATE UNIQUE INDEX "impersonation_sessions_one_active_auth_session"
  ON "impersonation_sessions" ("actor_user_session_id")
  WHERE status = 'ACTIVE'
    AND ended_at IS NULL
    AND actor_user_session_id IS NOT NULL;
