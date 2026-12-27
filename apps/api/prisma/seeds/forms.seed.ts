import type { Prisma } from '../../src/generated/prisma/client.js';
import { DEFAULT_ONBOARDING_FORMS } from '../../src/modules/forms/default-forms.catalog.js';
import { validateFormFields } from '../../src/modules/forms/forms.schema.js';

export async function seedDefaultForms(tx: Prisma.TransactionClient) {
  const creator =
    (await tx.staffMember.findFirst({ orderBy: { createdAt: 'asc' }, select: { userId: true } }))?.userId ??
    (await tx.user.findFirst({ orderBy: { createdAt: 'asc' }, select: { id: true } }))?.id;

  if (!creator) {
    return 0;
  }

  let created = 0;
  const now = new Date();

  for (const definition of DEFAULT_ONBOARDING_FORMS) {
    const existing = await tx.formDefinition.findFirst({
      where: { code: definition.code },
      select: { id: true },
    });
    if (existing) continue;

    const validatedFields = validateFormFields(definition.fields);
    await tx.formDefinition.create({
      data: {
        code: definition.code,
        version: 1,
        title: definition.title,
        description: definition.description,
        customerTypes: definition.customerTypes as Prisma.InputJsonValue,
        industries: definition.industries as Prisma.InputJsonValue,
        fields: validatedFields as unknown as Prisma.InputJsonValue,
        isPublished: true,
        publishedAt: now,
        isActive: true,
        createdById: creator,
      },
    });
    created++;
  }

  return created;
}
