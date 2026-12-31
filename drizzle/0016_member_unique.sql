-- One membership per user and organization. Where there are several, keep the
-- one with the strongest role, then the oldest, so nobody loses access.
DELETE FROM "member" WHERE "id" IN (
	SELECT "id" FROM (
		SELECT "id", row_number() OVER (
			PARTITION BY "organization_id", "user_id"
			ORDER BY CASE "role" WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, "created_at", "id"
		) AS "position"
		FROM "member"
	) AS "ranked"
	WHERE "position" > 1
);--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_organization_id_user_id_unique" UNIQUE("organization_id","user_id");
