import {
  defineNuxtModule,
  createResolver,
  logger
} from '@nuxt/kit'
import { fileURLToPath } from 'url'

export interface S3UploadOptions {
  /**
   * 上传模式
   * - 'api'    — 文件经 server 中转上传（适合小文件 / 需服务端处理）
   * - 'direct' — 客户端通过 presigned URL 直传 S3（适合大文件，减轻 server 负载）
   * - 'both'   — 同时开启两个端点，由客户端选择
   * @default 'both'
   */
  mode?: 'api' | 'direct' | 'both'
  /** Allowed MIME types. Default: image/jpeg, image/png, image/gif, image/webp */
  allowedTypes?: string[]
  /** Max file size in bytes. Default: 10MB */
  maxFileSize?: number
  /** S3 key prefix for uploaded files. Default: 'uploads/' */
  keyPrefix?: string
  /** Presigned URL 过期时间（秒）。仅 direct/both 模式有效。Default: 300 (5min) */
  presignExpires?: number
}

export default defineNuxtModule<S3UploadOptions>({
  meta: {
    name: 'nuxt-s3-upload',
    configKey: 's3Upload'
  },
  defaults: {
    mode: 'both',
    allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    maxFileSize: 10 * 1024 * 1024, // 10MB
    keyPrefix: 'uploads/',
    presignExpires: 300
  },
  setup (options, nuxt) {
    const resolver = createResolver(import.meta.url)
    const runtimeDir = fileURLToPath(new URL('./runtime', import.meta.url))

    // 注入模块配置到 runtimeConfig（服务端专用）
    nuxt.options.runtimeConfig.s3Upload = {
      mode: options.mode!,
      allowedTypes: options.allowedTypes!,
      maxFileSize: options.maxFileSize!,
      keyPrefix: options.keyPrefix!,
      presignExpires: options.presignExpires!
    }

    // 自动注入 S3 环境变量到 runtimeConfig
    nuxt.options.runtimeConfig.s3AccessKeyId = nuxt.options.runtimeConfig.s3AccessKeyId || process.env.S3_ACCESS_KEY_ID || ''
    nuxt.options.runtimeConfig.s3SecretAccessKey = nuxt.options.runtimeConfig.s3SecretAccessKey || process.env.S3_SECRET_ACCESS_KEY || ''
    nuxt.options.runtimeConfig.s3Region = nuxt.options.runtimeConfig.s3Region || process.env.S3_REGION || 'us-east-1'
    nuxt.options.runtimeConfig.s3Bucket = nuxt.options.runtimeConfig.s3Bucket || process.env.S3_BUCKET || ''
    nuxt.options.runtimeConfig.s3Endpoint = nuxt.options.runtimeConfig.s3Endpoint || process.env.S3_ENDPOINT || ''
    nuxt.options.runtimeConfig.s3PublicUrl = nuxt.options.runtimeConfig.s3PublicUrl || process.env.S3_PUBLIC_URL || ''

    // 生产环境校查必需 env
    const requiredEnvs = ['S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_BUCKET']
    const missing = requiredEnvs.filter(key => !process.env[key])
    if (missing.length > 0 && process.env.NODE_ENV === 'production') {
      logger.warn(`[nuxt-s3-upload] 生产环境缺少必需的环境变量: ${missing.join(', ')}`)
    }

    // 注册 runtime/server 目录（包含 upload API handler + presign handler）
    nuxt.hook('nitro:config', (nitroConfig) => {
      nitroConfig.scanDirs = nitroConfig.scanDirs || []
      nitroConfig.scanDirs.push(resolver.resolve(runtimeDir))
    })

    logger.info(`[nuxt-s3-upload] ✅ 已加载 — mode: ${options.mode}`)
  }
})
