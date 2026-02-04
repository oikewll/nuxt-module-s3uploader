import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { inferContentType, validateContentType, validateFileSize, validateMode, generateKey } from '../../utils/validate'

/**
 * POST /api/upload/presign
 *
 * 生成 presigned URL，客户端直接 PUT 上传到 S3（直传模式）。
 *
 * 请求 body (JSON):
 *   { filename: string, contentType?: string, size?: number }
 *
 * 响应:
 *   { presignedUrl, key, publicUrl, contentType, expiresIn }
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const uploadConfig = config.s3Upload || {}

  // --- mode 校查 ---
  const modeCheck = validateMode(uploadConfig.mode || 'both', 'presign')
  if (!modeCheck.valid) {
    throw createError({ statusCode: 405, statusMessage: modeCheck.error })
  }

  // --- S3 配置校查 ---
  if (!config.s3AccessKeyId || !config.s3SecretAccessKey || !config.s3Bucket) {
    throw createError({
      statusCode: 500,
      statusMessage: 'S3 配置不完整，请检查环境变量 S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY / S3_BUCKET'
    })
  }

  // --- 读取模块配置 ---
  const allowedTypes: string[] = uploadConfig.allowedTypes || ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
  const maxFileSize: number = uploadConfig.maxFileSize || 10 * 1024 * 1024
  const keyPrefix: string = uploadConfig.keyPrefix || 'uploads/'
  const presignExpires: number = uploadConfig.presignExpires || 300

  // --- 解析请求体 ---
  const body = await readBody<{ filename?: string; contentType?: string; size?: number }>(event)
  if (!body?.filename) {
    throw createError({ statusCode: 400, statusMessage: 'Missing required field: filename' })
  }

  // --- 推断并校查 Content-Type ---
  const contentType = inferContentType(body.filename, body.contentType)
  const typeCheck = validateContentType(contentType, allowedTypes)
  if (!typeCheck.valid) {
    throw createError({ statusCode: 400, statusMessage: typeCheck.error })
  }

  // --- 预校查文件大小（客户端传入） ---
  if (body.size) {
    const sizeCheck = validateFileSize(body.size, maxFileSize)
    if (!sizeCheck.valid) {
      throw createError({ statusCode: 400, statusMessage: sizeCheck.error })
    }
  }

  // --- 生成 S3 key ---
  const key = generateKey(body.filename, keyPrefix)

  // --- 初始化 S3 客户端 ---
  const s3Config: any = {
    region: config.s3Region || 'us-east-1',
    credentials: {
      accessKeyId: config.s3AccessKeyId,
      secretAccessKey: config.s3SecretAccessKey
    }
  }
  if (config.s3Endpoint) {
    s3Config.endpoint = config.s3Endpoint
    s3Config.forcePathStyle = true
  }

  const s3 = new S3Client(s3Config)

  // --- 生成 presigned URL ---
  const presignedUrl = await getSignedUrl(s3, new PutObjectCommand({
    Bucket: config.s3Bucket,
    Key: key,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000'
  }), { expiresIn: presignExpires })

  // --- 拼接公开 URL ---
  const baseUrl = (config.s3PublicUrl || '').replace(/\/$/, '')
  const publicUrl = `${baseUrl}/${key}`

  return { presignedUrl, key, publicUrl, contentType, expiresIn: presignExpires }
})
