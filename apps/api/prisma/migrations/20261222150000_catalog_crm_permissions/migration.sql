WITH "domain_permissions" AS (
  INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "isSensitive", "isDelegable", "createdAt", "updatedAt")
  VALUES
    (gen_random_uuid(), 'Manage service catalog', 'catalog.manage', 'Manage service and plan catalog records.', 'SYSTEM', false, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'Manage quote requests', 'quote-requests.manage', 'View and update customer quote requests.', 'SYSTEM', true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  ON CONFLICT ("code") DO UPDATE SET "updatedAt" = "permissions"."updatedAt"
  RETURNING "id"
)
INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT "roles"."id", "permissions"."id", 'SYSTEM'
FROM "roles" CROSS JOIN "permissions"
WHERE "roles"."scope" = 'SYSTEM' AND "roles"."code" = 'SYSTEM_ADMIN'
  AND "permissions"."code" IN ('catalog.manage', 'quote-requests.manage')
  AND "permissions"."isActive" = true AND "permissions"."deletedAt" IS NULL
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
