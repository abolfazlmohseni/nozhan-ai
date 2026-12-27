INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "audience", "moduleKey", "isSensitive", "isDelegable", "createdAt", "updatedAt")
VALUES (gen_random_uuid(), 'Manage staff permissions', 'admin.roles.manage', 'Assign system permissions to active staff accounts.', 'SYSTEM', 'ADMIN', 'authorization', true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT r."id", p."id", 'SYSTEM'
FROM "roles" r JOIN "permissions" p ON p."code" = 'admin.roles.manage'
WHERE r."code" = 'SYSTEM_ADMIN' AND r."scope" = 'SYSTEM' AND p."scope" = 'SYSTEM' AND p."isActive" = true AND p."deletedAt" IS NULL
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
