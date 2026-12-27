WITH "quote_permission" AS (
    INSERT INTO "permissions" (
        "id", "name", "code", "description", "scope", "isSensitive", "isDelegable", "createdAt", "updatedAt"
    ) VALUES (
        gen_random_uuid(), 'Manage quote requests', 'quote-requests.manage',
        'View and update customer quote requests.', 'SYSTEM', true, false,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
    ON CONFLICT ("code") DO UPDATE SET "updatedAt" = "permissions"."updatedAt"
    RETURNING "id"
)
INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT "roles"."id", "quote_permission"."id", 'SYSTEM'
FROM "roles", "quote_permission"
WHERE "roles"."scope" = 'SYSTEM' AND "roles"."code" = 'SYSTEM_ADMIN'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
