import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp, { type Metadata as SharpMetadata } from 'sharp';
import { MediaKind, MediaOptimizationMode } from '../../generated/prisma/enums.js';

const execFileAsync = promisify(execFile);
const MAX_HIGH_QUALITY_DIMENSION = 2560;
const MAX_INPUT_PIXELS = 40_000_000; // 40 MP ceiling to block decompression bombs

// Bound libvips native memory cache & thread concurrency globally to prevent RSS bloat
const SHARP_CONCURRENCY = Math.max(1, Number(process.env.MEDIA_SHARP_CONCURRENCY ?? 2) || 2);
sharp.cache({ memory: 32, files: 0, items: 50 });
sharp.concurrency(SHARP_CONCURRENCY);

class BoundedMediaSemaphore {
  private active = 0;
  private readonly queue: Array<() => void> = [];

  constructor(
    private readonly maxConcurrent: number,
    private readonly maxQueue: number,
  ) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrent) {
      if (this.queue.length >= this.maxQueue) {
        throw new ServiceUnavailableException('MEDIA_OPTIMIZER_BUSY_RETRY_LATER');
      }
      await new Promise<void>(resolve => this.queue.push(resolve));
    }
    this.active++;
    try {
      await new Promise<void>(resolve => setImmediate(resolve));
      return await task();
    } finally {
      this.active--;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

export interface OptimizationInput {
  buffer: Buffer;
  mimeType: string;
  extension: string;
  mediaKind: MediaKind;
  mode: MediaOptimizationMode;
  legalImmutable: boolean;
}

export interface OptimizationResult {
  buffer: Buffer;
  mimeType: string;
  extension: string;
  optimizationApplied: boolean;
  width: number | null;
  height: number | null;
  summary: Record<string, unknown>;
}

export interface FileOptimizationInput {
  filePath: string;
  originalSizeBytes: number;
  mimeType: string;
  extension: string;
  mediaKind: MediaKind;
  mode: MediaOptimizationMode;
  legalImmutable: boolean;
}

export interface FileOptimizationResult {
  outputPath: string;
  outputSizeBytes: number;
  isNewTempFile: boolean;
  mimeType: string;
  extension: string;
  optimizationApplied: boolean;
  width: number | null;
  height: number | null;
  summary: Record<string, unknown>;
}

@Injectable()
export class MediaOptimizerService {
  private ffmpegAvailableCache: boolean | null = null;
  private readonly imageSemaphore = new BoundedMediaSemaphore(
    Math.max(1, Number(process.env.MEDIA_IMAGE_MAX_CONCURRENT ?? 2) || 2),
    15,
  );
  private readonly videoSemaphore = new BoundedMediaSemaphore(
    Math.max(1, Number(process.env.MEDIA_VIDEO_MAX_CONCURRENT ?? 1) || 1),
    5,
  );

  /**
   * File-path-based optimization: reads directly from disk and writes to a temp file
   * without holding full media buffers in Node.js heap RAM.
   */
  async optimizeFile(input: FileOptimizationInput): Promise<FileOptimizationResult> {
    if (input.legalImmutable || input.mode === MediaOptimizationMode.NONE) {
      return {
        outputPath: input.filePath,
        outputSizeBytes: input.originalSizeBytes,
        isNewTempFile: false,
        mimeType: input.mimeType,
        extension: input.extension,
        optimizationApplied: false,
        width: null,
        height: null,
        summary: {
          mode: MediaOptimizationMode.NONE,
          reason: input.legalImmutable ? 'LEGAL_IMMUTABLE_PRESERVED' : 'OPTIMIZATION_DISABLED',
        },
      };
    }

    if (input.mediaKind === MediaKind.IMAGE) {
      return this.imageSemaphore.run(() => this.optimizeImageFile(input));
    }

    if (input.mediaKind === MediaKind.VIDEO) {
      return this.videoSemaphore.run(() => this.optimizeVideoFile(input));
    }

    return {
      outputPath: input.filePath,
      outputSizeBytes: input.originalSizeBytes,
      isNewTempFile: false,
      mimeType: input.mimeType,
      extension: input.extension,
      optimizationApplied: false,
      width: null,
      height: null,
      summary: { mode: input.mode, reason: 'MEDIA_KIND_PRESERVED' },
    };
  }

  /**
   * Buffer-based optimization (kept for unit tests and small in-memory inputs).
   */
  async optimize(input: OptimizationInput): Promise<OptimizationResult> {
    if (input.legalImmutable || input.mode === MediaOptimizationMode.NONE) {
      return {
        buffer: input.buffer,
        mimeType: input.mimeType,
        extension: input.extension,
        optimizationApplied: false,
        width: null,
        height: null,
        summary: {
          mode: MediaOptimizationMode.NONE,
          reason: input.legalImmutable ? 'LEGAL_IMMUTABLE_PRESERVED' : 'OPTIMIZATION_DISABLED',
        },
      };
    }

    if (input.mediaKind === MediaKind.IMAGE) {
      return this.imageSemaphore.run(() => this.optimizeImageBuffer(input));
    }

    if (input.mediaKind === MediaKind.VIDEO) {
      return this.videoSemaphore.run(() => this.optimizeVideoBuffer(input));
    }

    return {
      buffer: input.buffer,
      mimeType: input.mimeType,
      extension: input.extension,
      optimizationApplied: false,
      width: null,
      height: null,
      summary: { mode: input.mode, reason: 'MEDIA_KIND_PRESERVED' },
    };
  }

  private async optimizeImageFile(input: FileOptimizationInput): Promise<FileOptimizationResult> {
    let meta: SharpMetadata;
    try {
      meta = await sharp(input.filePath, { failOn: 'error', limitInputPixels: MAX_INPUT_PIXELS }).metadata();
    } catch {
      return {
        outputPath: input.filePath,
        outputSizeBytes: input.originalSizeBytes,
        isNewTempFile: false,
        mimeType: input.mimeType,
        extension: input.extension,
        optimizationApplied: false,
        width: null,
        height: null,
        summary: { mode: input.mode, reason: 'IMAGE_DECODE_SKIPPED' },
      };
    }

    const width = typeof meta.width === 'number' ? meta.width : null;
    const height = typeof meta.height === 'number' ? meta.height : null;

    if (typeof meta.pages === 'number' && meta.pages > 1) {
      return {
        outputPath: input.filePath,
        outputSizeBytes: input.originalSizeBytes,
        isNewTempFile: false,
        mimeType: input.mimeType,
        extension: input.extension,
        optimizationApplied: false,
        width,
        height,
        summary: { mode: input.mode, reason: 'ANIMATED_IMAGE_PRESERVED', pages: meta.pages },
      };
    }

    const outPath = `${input.filePath}.opt`;
    try {
      let pipeline = sharp(input.filePath, { failOn: 'error', limitInputPixels: MAX_INPUT_PIXELS }).rotate();
      let targetMime = input.mimeType;
      let targetExt = input.extension;

      if (input.mode === MediaOptimizationMode.LOSSLESS) {
        if (input.mimeType === 'image/png') {
          await pipeline.png({ compressionLevel: 9, effort: 8, adaptiveFiltering: true }).toFile(outPath);
        } else if (input.mimeType === 'image/webp') {
          await pipeline.webp({ lossless: true, effort: 5 }).toFile(outPath);
        } else if (input.mimeType === 'image/jpeg') {
          await pipeline.jpeg({ quality: 94, mozjpeg: true, progressive: true }).toFile(outPath);
        } else {
          return {
            outputPath: input.filePath,
            outputSizeBytes: input.originalSizeBytes,
            isNewTempFile: false,
            mimeType: input.mimeType,
            extension: input.extension,
            optimizationApplied: false,
            width,
            height,
            summary: { mode: input.mode, reason: 'FORMAT_ALREADY_OPTIMAL' },
          };
        }
      } else {
        if (
          (width !== null && width > MAX_HIGH_QUALITY_DIMENSION) ||
          (height !== null && height > MAX_HIGH_QUALITY_DIMENSION)
        ) {
          pipeline = pipeline.resize({
            width: MAX_HIGH_QUALITY_DIMENSION,
            height: MAX_HIGH_QUALITY_DIMENSION,
            fit: 'inside',
            withoutEnlargement: true,
          });
        }

        if (input.mimeType === 'image/avif') {
          await pipeline.avif({ quality: 65, effort: 4 }).toFile(outPath);
          targetMime = 'image/avif';
          targetExt = 'avif';
        } else {
          await pipeline
            .webp({ quality: 84, alphaQuality: 92, effort: 5, smartSubsample: true })
            .toFile(outPath);
          targetMime = 'image/webp';
          targetExt = 'webp';
        }
      }

      const outStats = await stat(outPath);
      if (outStats.size >= input.originalSizeBytes || outStats.size === 0) {
        await rm(outPath, { force: true }).catch(() => undefined);
        return {
          outputPath: input.filePath,
          outputSizeBytes: input.originalSizeBytes,
          isNewTempFile: false,
          mimeType: input.mimeType,
          extension: input.extension,
          optimizationApplied: false,
          width,
          height,
          summary: {
            mode: input.mode,
            reason: 'ORIGINAL_ALREADY_SMALLER',
            originalBytes: input.originalSizeBytes,
            candidateBytes: outStats.size,
          },
        };
      }

      const outMeta = await sharp(outPath, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
      const savedBytes = input.originalSizeBytes - outStats.size;
      const savedPercent = Number(((savedBytes / input.originalSizeBytes) * 100).toFixed(2));

      return {
        outputPath: outPath,
        outputSizeBytes: outStats.size,
        isNewTempFile: true,
        mimeType: targetMime,
        extension: targetExt,
        optimizationApplied: true,
        width: typeof outMeta.width === 'number' ? outMeta.width : width,
        height: typeof outMeta.height === 'number' ? outMeta.height : height,
        summary: {
          mode: input.mode,
          encoder: 'sharp',
          originalFormat: input.mimeType,
          outputFormat: targetMime,
          originalBytes: input.originalSizeBytes,
          storedBytes: outStats.size,
          savedBytes,
          savedPercent,
          exifStripped: true,
        },
      };
    } catch {
      await rm(outPath, { force: true }).catch(() => undefined);
      return {
        outputPath: input.filePath,
        outputSizeBytes: input.originalSizeBytes,
        isNewTempFile: false,
        mimeType: input.mimeType,
        extension: input.extension,
        optimizationApplied: false,
        width,
        height,
        summary: { mode: input.mode, reason: 'OPTIMIZATION_FALLBACK_ORIGINAL' },
      };
    }
  }

  private async optimizeVideoFile(input: FileOptimizationInput): Promise<FileOptimizationResult> {
    if (input.mode !== MediaOptimizationMode.HIGH_QUALITY) {
      return {
        outputPath: input.filePath,
        outputSizeBytes: input.originalSizeBytes,
        isNewTempFile: false,
        mimeType: input.mimeType,
        extension: input.extension,
        optimizationApplied: false,
        width: null,
        height: null,
        summary: { mode: input.mode, reason: 'VIDEO_LOSSLESS_PASSTHROUGH' },
      };
    }

    const hasFfmpeg = await this.isFfmpegAvailable();
    if (!hasFfmpeg) {
      return {
        outputPath: input.filePath,
        outputSizeBytes: input.originalSizeBytes,
        isNewTempFile: false,
        mimeType: input.mimeType,
        extension: input.extension,
        optimizationApplied: false,
        width: null,
        height: null,
        summary: { mode: input.mode, reason: 'FFMPEG_NOT_INSTALLED' },
      };
    }

    const outPath = `${input.filePath}.opt.mp4`;
    try {
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-threads',
          '2',
          '-i',
          input.filePath,
          '-map_metadata',
          '-1',
          '-c:v',
          'libx264',
          '-preset',
          'medium',
          '-crf',
          '23',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          outPath,
        ],
        { timeout: 120_000 },
      );

      const outStats = await stat(outPath);
      if (outStats.size >= input.originalSizeBytes || outStats.size === 0) {
        await rm(outPath, { force: true }).catch(() => undefined);
        return {
          outputPath: input.filePath,
          outputSizeBytes: input.originalSizeBytes,
          isNewTempFile: false,
          mimeType: input.mimeType,
          extension: input.extension,
          optimizationApplied: false,
          width: null,
          height: null,
          summary: {
            mode: input.mode,
            encoder: 'ffmpeg',
            reason: 'ORIGINAL_ALREADY_SMALLER',
            originalBytes: input.originalSizeBytes,
            candidateBytes: outStats.size,
          },
        };
      }

      const savedBytes = input.originalSizeBytes - outStats.size;
      const savedPercent = Number(((savedBytes / input.originalSizeBytes) * 100).toFixed(2));
      return {
        outputPath: outPath,
        outputSizeBytes: outStats.size,
        isNewTempFile: true,
        mimeType: 'video/mp4',
        extension: 'mp4',
        optimizationApplied: true,
        width: null,
        height: null,
        summary: {
          mode: input.mode,
          encoder: 'ffmpeg',
          codec: 'libx264-crf23',
          originalBytes: input.originalSizeBytes,
          storedBytes: outStats.size,
          savedBytes,
          savedPercent,
          faststart: true,
        },
      };
    } catch {
      await rm(outPath, { force: true }).catch(() => undefined);
      return {
        outputPath: input.filePath,
        outputSizeBytes: input.originalSizeBytes,
        isNewTempFile: false,
        mimeType: input.mimeType,
        extension: input.extension,
        optimizationApplied: false,
        width: null,
        height: null,
        summary: { mode: input.mode, encoder: 'ffmpeg', reason: 'VIDEO_TRANSCODE_FALLBACK_ORIGINAL' },
      };
    }
  }

  private async optimizeImageBuffer(input: OptimizationInput): Promise<OptimizationResult> {
    let meta: SharpMetadata;
    try {
      meta = await sharp(input.buffer, { failOn: 'error', limitInputPixels: MAX_INPUT_PIXELS }).metadata();
    } catch {
      return {
        buffer: input.buffer,
        mimeType: input.mimeType,
        extension: input.extension,
        optimizationApplied: false,
        width: null,
        height: null,
        summary: { mode: input.mode, reason: 'IMAGE_DECODE_SKIPPED' },
      };
    }

    const width = typeof meta.width === 'number' ? meta.width : null;
    const height = typeof meta.height === 'number' ? meta.height : null;

    if (typeof meta.pages === 'number' && meta.pages > 1) {
      return {
        buffer: input.buffer,
        mimeType: input.mimeType,
        extension: input.extension,
        optimizationApplied: false,
        width,
        height,
        summary: { mode: input.mode, reason: 'ANIMATED_IMAGE_PRESERVED', pages: meta.pages },
      };
    }

    try {
      let pipeline = sharp(input.buffer, { failOn: 'error', limitInputPixels: MAX_INPUT_PIXELS }).rotate();
      let candidate: Buffer;
      let targetMime = input.mimeType;
      let targetExt = input.extension;

      if (input.mode === MediaOptimizationMode.LOSSLESS) {
        if (input.mimeType === 'image/png') {
          candidate = await pipeline.png({ compressionLevel: 9, effort: 8, adaptiveFiltering: true }).toBuffer();
        } else if (input.mimeType === 'image/webp') {
          candidate = await pipeline.webp({ lossless: true, effort: 5 }).toBuffer();
        } else if (input.mimeType === 'image/jpeg') {
          candidate = await pipeline.jpeg({ quality: 94, mozjpeg: true, progressive: true }).toBuffer();
        } else {
          return {
            buffer: input.buffer,
            mimeType: input.mimeType,
            extension: input.extension,
            optimizationApplied: false,
            width,
            height,
            summary: { mode: input.mode, reason: 'FORMAT_ALREADY_OPTIMAL' },
          };
        }
      } else {
        if (
          (width !== null && width > MAX_HIGH_QUALITY_DIMENSION) ||
          (height !== null && height > MAX_HIGH_QUALITY_DIMENSION)
        ) {
          pipeline = pipeline.resize({
            width: MAX_HIGH_QUALITY_DIMENSION,
            height: MAX_HIGH_QUALITY_DIMENSION,
            fit: 'inside',
            withoutEnlargement: true,
          });
        }

        if (input.mimeType === 'image/avif') {
          candidate = await pipeline.avif({ quality: 65, effort: 4 }).toBuffer();
          targetMime = 'image/avif';
          targetExt = 'avif';
        } else {
          candidate = await pipeline
            .webp({ quality: 84, alphaQuality: 92, effort: 5, smartSubsample: true })
            .toBuffer();
          targetMime = 'image/webp';
          targetExt = 'webp';
        }
      }

      if (candidate.length >= input.buffer.length) {
        return {
          buffer: input.buffer,
          mimeType: input.mimeType,
          extension: input.extension,
          optimizationApplied: false,
          width,
          height,
          summary: {
            mode: input.mode,
            reason: 'ORIGINAL_ALREADY_SMALLER',
            originalBytes: input.buffer.length,
            candidateBytes: candidate.length,
          },
        };
      }

      const outMeta = await sharp(candidate, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
      const savedBytes = input.buffer.length - candidate.length;
      const savedPercent = Number(((savedBytes / input.buffer.length) * 100).toFixed(2));

      return {
        buffer: candidate,
        mimeType: targetMime,
        extension: targetExt,
        optimizationApplied: true,
        width: typeof outMeta.width === 'number' ? outMeta.width : width,
        height: typeof outMeta.height === 'number' ? outMeta.height : height,
        summary: {
          mode: input.mode,
          encoder: 'sharp',
          originalFormat: input.mimeType,
          outputFormat: targetMime,
          originalBytes: input.buffer.length,
          storedBytes: candidate.length,
          savedBytes,
          savedPercent,
          exifStripped: true,
        },
      };
    } catch {
      return {
        buffer: input.buffer,
        mimeType: input.mimeType,
        extension: input.extension,
        optimizationApplied: false,
        width,
        height,
        summary: { mode: input.mode, reason: 'OPTIMIZATION_FALLBACK_ORIGINAL' },
      };
    }
  }

  private async optimizeVideoBuffer(input: OptimizationInput): Promise<OptimizationResult> {
    const workDir = await mkdtemp(path.join(tmpdir(), 'noujan-video-'));
    const inPath = path.join(workDir, `input.${input.extension}`);
    try {
      await writeFile(inPath, input.buffer);
      const res = await this.optimizeVideoFile({
        filePath: inPath,
        originalSizeBytes: input.buffer.length,
        mimeType: input.mimeType,
        extension: input.extension,
        mediaKind: input.mediaKind,
        mode: input.mode,
        legalImmutable: input.legalImmutable,
      });
      const outBuffer = res.isNewTempFile ? await readFile(res.outputPath) : input.buffer;
      return {
        buffer: outBuffer,
        mimeType: res.mimeType,
        extension: res.extension,
        optimizationApplied: res.optimizationApplied,
        width: res.width,
        height: res.height,
        summary: res.summary,
      };
    } finally {
      await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  private async isFfmpegAvailable(): Promise<boolean> {
    if (this.ffmpegAvailableCache !== null) return this.ffmpegAvailableCache;
    try {
      await execFileAsync('ffmpeg', ['-version'], { timeout: 3000 });
      this.ffmpegAvailableCache = true;
    } catch {
      this.ffmpegAvailableCache = false;
    }
    return this.ffmpegAvailableCache;
  }
}
