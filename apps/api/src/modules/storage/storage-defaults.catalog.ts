import {
  AssetCategory,
  AssetVisibility,
  MediaOptimizationMode,
  StorageDriverType,
  StorageReplicationMode,
} from '../../generated/prisma/enums.js';

export const DEFAULT_LOCAL_BACKEND_CODE = 'local-main-server';

export const LEGAL_IMMUTABLE_CATEGORIES: ReadonlySet<AssetCategory> = new Set([
  AssetCategory.KYC_IDENTITY,
  AssetCategory.CONTRACT_DOCUMENT,
  AssetCategory.FINANCIAL_RECEIPT,
  AssetCategory.SOFTWARE_ARTIFACT,
]);

export interface DefaultRoutingRuleSeed {
  category: AssetCategory;
  label: string;
  replicationMode: StorageReplicationMode;
  visibility: AssetVisibility;
  optimizationMode: MediaOptimizationMode;
  legalImmutable: boolean;
  rejectDuplicateImages: boolean;
  rejectDuplicateVideos: boolean;
  rejectDuplicateDocuments: boolean;
  maxFileSizeBytes: bigint;
  allowedMimeTypes: string[];
}

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
const VIDEO_MIMES = ['video/mp4', 'video/webm', 'video/quicktime'];
const AUDIO_MIMES = ['audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/mp4'];
const LEGAL_DOC_MIMES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export const DEFAULT_LOCAL_BACKEND_SEED = {
  code: DEFAULT_LOCAL_BACKEND_CODE,
  name: 'Main Application Server (Local Disk)',
  driverType: StorageDriverType.LOCAL_SERVER,
  isEnabled: true,
  isDefault: true,
  priority: 100,
  config: {
    basePath: 'storage/media',
    publicBaseUrl: null,
  },
} as const;

export const DEFAULT_STORAGE_ROUTING_RULES: readonly DefaultRoutingRuleSeed[] = [
  {
    category: AssetCategory.KYC_IDENTITY,
    label: 'مدارک هویتی و احراز هویت (KYC)',
    replicationMode: StorageReplicationMode.SINGLE,
    visibility: AssetVisibility.PRIVATE,
    optimizationMode: MediaOptimizationMode.NONE,
    legalImmutable: true,
    rejectDuplicateImages: true,
    rejectDuplicateVideos: true,
    rejectDuplicateDocuments: false,
    maxFileSizeBytes: 25n * 1024n * 1024n,
    allowedMimeTypes: LEGAL_DOC_MIMES,
  },
  {
    category: AssetCategory.CONTRACT_DOCUMENT,
    label: 'قراردادها و پیوست‌های حقوقی',
    replicationMode: StorageReplicationMode.SINGLE,
    visibility: AssetVisibility.PRIVATE,
    optimizationMode: MediaOptimizationMode.NONE,
    legalImmutable: true,
    rejectDuplicateImages: true,
    rejectDuplicateVideos: true,
    rejectDuplicateDocuments: false,
    maxFileSizeBytes: 50n * 1024n * 1024n,
    allowedMimeTypes: LEGAL_DOC_MIMES,
  },
  {
    category: AssetCategory.FINANCIAL_RECEIPT,
    label: 'فیش‌های واریزی و اسناد مالی',
    replicationMode: StorageReplicationMode.SINGLE,
    visibility: AssetVisibility.PRIVATE,
    optimizationMode: MediaOptimizationMode.NONE,
    legalImmutable: true,
    rejectDuplicateImages: true,
    rejectDuplicateVideos: true,
    rejectDuplicateDocuments: false,
    maxFileSizeBytes: 25n * 1024n * 1024n,
    allowedMimeTypes: LEGAL_DOC_MIMES,
  },
  {
    category: AssetCategory.ARTICLE_MEDIA,
    label: 'تصاویر و ویدئوهای مقالات و وبلاگ',
    replicationMode: StorageReplicationMode.SINGLE,
    visibility: AssetVisibility.PUBLIC,
    optimizationMode: MediaOptimizationMode.HIGH_QUALITY,
    legalImmutable: false,
    rejectDuplicateImages: true,
    rejectDuplicateVideos: true,
    rejectDuplicateDocuments: false,
    maxFileSizeBytes: 200n * 1024n * 1024n,
    allowedMimeTypes: [...IMAGE_MIMES, ...VIDEO_MIMES, 'application/pdf'],
  },
  {
    category: AssetCategory.PUBLIC_SITE_MEDIA,
    label: 'رسانه‌های سایت عمومی، نمونه‌کار و قالب‌ها',
    replicationMode: StorageReplicationMode.SINGLE,
    visibility: AssetVisibility.PUBLIC,
    optimizationMode: MediaOptimizationMode.HIGH_QUALITY,
    legalImmutable: false,
    rejectDuplicateImages: true,
    rejectDuplicateVideos: true,
    rejectDuplicateDocuments: false,
    maxFileSizeBytes: 200n * 1024n * 1024n,
    allowedMimeTypes: [...IMAGE_MIMES, ...VIDEO_MIMES],
  },
  {
    category: AssetCategory.TRAINING_MEDIA,
    label: 'فایل‌ها و ویدئوهای آموزشی آکادمی',
    replicationMode: StorageReplicationMode.SINGLE,
    visibility: AssetVisibility.PRIVATE,
    optimizationMode: MediaOptimizationMode.HIGH_QUALITY,
    legalImmutable: false,
    rejectDuplicateImages: true,
    rejectDuplicateVideos: true,
    rejectDuplicateDocuments: false,
    maxFileSizeBytes: 500n * 1024n * 1024n,
    allowedMimeTypes: [...IMAGE_MIMES, ...VIDEO_MIMES, ...AUDIO_MIMES, 'application/pdf'],
  },
  {
    category: AssetCategory.PROJECT_ONBOARDING,
    label: 'فایل‌های فرم اجرایی و برندینگ پروژه',
    replicationMode: StorageReplicationMode.SINGLE,
    visibility: AssetVisibility.PRIVATE,
    optimizationMode: MediaOptimizationMode.HIGH_QUALITY,
    legalImmutable: false,
    rejectDuplicateImages: true,
    rejectDuplicateVideos: true,
    rejectDuplicateDocuments: false,
    maxFileSizeBytes: 150n * 1024n * 1024n,
    allowedMimeTypes: [...IMAGE_MIMES, ...VIDEO_MIMES, 'application/pdf', 'application/zip'],
  },
  {
    category: AssetCategory.TICKET_ATTACHMENT,
    label: 'پیوست‌های تیکت پشتیبانی',
    replicationMode: StorageReplicationMode.SINGLE,
    visibility: AssetVisibility.PRIVATE,
    optimizationMode: MediaOptimizationMode.HIGH_QUALITY,
    legalImmutable: false,
    rejectDuplicateImages: true,
    rejectDuplicateVideos: true,
    rejectDuplicateDocuments: false,
    maxFileSizeBytes: 100n * 1024n * 1024n,
    allowedMimeTypes: [...IMAGE_MIMES, ...VIDEO_MIMES, ...AUDIO_MIMES, 'application/pdf', 'application/zip'],
  },
  {
    category: AssetCategory.SOFTWARE_ARTIFACT,
    label: 'بسته‌های افزونه و نرم‌افزار',
    replicationMode: StorageReplicationMode.SINGLE,
    visibility: AssetVisibility.PRIVATE,
    optimizationMode: MediaOptimizationMode.NONE,
    legalImmutable: true,
    rejectDuplicateImages: false,
    rejectDuplicateVideos: false,
    rejectDuplicateDocuments: false,
    maxFileSizeBytes: 300n * 1024n * 1024n,
    allowedMimeTypes: ['application/zip'],
  },
  {
    category: AssetCategory.GENERAL,
    label: 'سایر فایل‌ها',
    replicationMode: StorageReplicationMode.SINGLE,
    visibility: AssetVisibility.PRIVATE,
    optimizationMode: MediaOptimizationMode.HIGH_QUALITY,
    legalImmutable: false,
    rejectDuplicateImages: true,
    rejectDuplicateVideos: true,
    rejectDuplicateDocuments: false,
    maxFileSizeBytes: 100n * 1024n * 1024n,
    allowedMimeTypes: [...IMAGE_MIMES, ...VIDEO_MIMES, ...AUDIO_MIMES, 'application/pdf', 'application/zip', 'font/ttf', 'font/otf'],
  },
];
