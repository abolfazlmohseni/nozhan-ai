INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "audience", "moduleKey", "isSensitive", "isDelegable", "createdAt", "updatedAt")
VALUES (gen_random_uuid(), 'Manage members across company projects', 'projects.members.manage', 'Manage membership for projects within an authorized company.', 'COMPANY', 'CUSTOMER', 'projects', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
