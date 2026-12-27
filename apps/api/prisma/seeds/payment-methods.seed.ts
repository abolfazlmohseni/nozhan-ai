import type { Prisma } from '../../src/generated/prisma/client.js';
import { CustomerType, PaymentMethodType } from '../../src/generated/prisma/enums.js';

const DEFAULT_PAYMENT_METHODS = [
  {
    code: 'zibal-online',
    title: 'پرداخت آنلاین بانکی (درگاه زیبال)',
    type: PaymentMethodType.ONLINE_GATEWAY,
    isEnabled: true,
    sortOrder: 10,
    allowedCustomerTypes: [] as CustomerType[],
    minAmount: 10_000n,
    maxAmount: 1_000_000_000n,
    requiresReceiptUpload: false,
    requiresManualApproval: false,
    details: {
      provider: 'ZIBAL',
      instructions: 'پرداخت آنی با کلیه کارت‌های عضو شتاب و تایید خودکار.',
    },
  },
  {
    code: 'card-to-card',
    title: 'کارت به کارت',
    type: PaymentMethodType.CARD_TO_CARD,
    isEnabled: true,
    sortOrder: 20,
    allowedCustomerTypes: [CustomerType.INDIVIDUAL],
    minAmount: 100_000n,
    maxAmount: 100_000_000n,
    requiresReceiptUpload: true,
    requiresManualApproval: true,
    details: {
      bankName: 'قابل تنظیم در پنل مالی',
      cardNumber: '0000-0000-0000-0000',
      cardHolderName: 'نوژان تک',
      instructions: 'پس از واریز، تصویر فیش واریزی را در دسته FINANCIAL_RECEIPT آپلود و کد پیگیری را ثبت کنید.',
    },
  },
  {
    code: 'corporate-bank-transfer',
    title: 'واریز به حساب رسمی / پایا / ساتنا (اشخاص حقوقی و مبالغ بالا)',
    type: PaymentMethodType.BANK_TRANSFER,
    isEnabled: true,
    sortOrder: 30,
    allowedCustomerTypes: [CustomerType.ORGANIZATION],
    minAmount: 1_000_000n,
    maxAmount: null,
    requiresReceiptUpload: true,
    requiresManualApproval: true,
    details: {
      bankName: 'قابل تنظیم در پنل مالی',
      iban: 'IR000000000000000000000000',
      accountNumber: '0000000000',
      accountHolderName: 'شرکت نوژان تک',
      instructions: 'واریز صرفاً از حساب رسمی سازمان جهت صدور فاکتور رسمی و ثبت در سامانه مودیان.',
    },
  },
  {
    code: 'company-wallet',
    title: 'پرداخت از موجودی کیف پول شرکت',
    type: PaymentMethodType.WALLET,
    isEnabled: true,
    sortOrder: 40,
    allowedCustomerTypes: [] as CustomerType[],
    minAmount: 1n,
    maxAmount: null,
    requiresReceiptUpload: false,
    requiresManualApproval: false,
    details: {
      instructions: 'کسر آنی و خودکار از موجودی تاییدشده کیف پول شرکت.',
    },
  },
] as const;

export async function seedDefaultPaymentMethods(tx: Prisma.TransactionClient) {
  let createdPaymentMethods = 0;
  for (const method of DEFAULT_PAYMENT_METHODS) {
    const existing = await tx.paymentMethodConfig.findUnique({
      where: { code: method.code },
      select: { id: true },
    });
    if (existing) continue;

    await tx.paymentMethodConfig.create({
      data: {
        code: method.code,
        title: method.title,
        type: method.type,
        isEnabled: method.isEnabled,
        sortOrder: method.sortOrder,
        allowedCustomerTypes: [...method.allowedCustomerTypes],
        minAmount: method.minAmount,
        maxAmount: method.maxAmount,
        requiresReceiptUpload: method.requiresReceiptUpload,
        requiresManualApproval: method.requiresManualApproval,
        details: method.details as Prisma.InputJsonValue,
      },
    });
    createdPaymentMethods++;
  }
  return createdPaymentMethods;
}
