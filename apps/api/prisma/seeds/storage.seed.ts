import type { Prisma } from '../../src/generated/prisma/client.js';
import {
  DEFAULT_LOCAL_BACKEND_SEED,
  DEFAULT_STORAGE_ROUTING_RULES,
} from '../../src/modules/storage/storage-defaults.catalog.js';

export async function seedDefaultStorage(tx: Prisma.TransactionClient) {
  let localBackend = await tx.storageBackend.findUnique({
    where: { code: DEFAULT_LOCAL_BACKEND_SEED.code },
  });
  let createdBackends = 0;

  if (!localBackend) {
    localBackend = await tx.storageBackend.create({
      data: {
        code: DEFAULT_LOCAL_BACKEND_SEED.code,
        name: DEFAULT_LOCAL_BACKEND_SEED.name,
        driverType: DEFAULT_LOCAL_BACKEND_SEED.driverType,
        isEnabled: DEFAULT_LOCAL_BACKEND_SEED.isEnabled,
        isDefault: DEFAULT_LOCAL_BACKEND_SEED.isDefault,
        priority: DEFAULT_LOCAL_BACKEND_SEED.priority,
        config: DEFAULT_LOCAL_BACKEND_SEED.config as Prisma.InputJsonValue,
      },
    });
    createdBackends++;
  }

  let createdRules = 0;
  for (const rule of DEFAULT_STORAGE_ROUTING_RULES) {
    const existing = await tx.storageRoutingRule.findUnique({
      where: { category: rule.category },
      select: { id: true },
    });
    if (existing) continue;

    await tx.storageRoutingRule.create({
      data: {
        category: rule.category,
        label: rule.label,
        replicationMode: rule.replicationMode,
        primaryBackendId: localBackend.id,
        targetBackendIds: [localBackend.id],
        visibility: rule.visibility,
        optimizationMode: rule.optimizationMode,
        legalImmutable: rule.legalImmutable,
        rejectDuplicateImages: rule.rejectDuplicateImages,
        rejectDuplicateVideos: rule.rejectDuplicateVideos,
        rejectDuplicateDocuments: rule.rejectDuplicateDocuments,
        maxFileSizeBytes: rule.maxFileSizeBytes,
        allowedMimeTypes: rule.allowedMimeTypes,
      },
    });
    createdRules++;
  }

  return { createdBackends, createdRules };
}
