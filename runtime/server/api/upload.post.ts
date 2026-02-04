import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { readMultipartFormData } from 'h3'
import { inferContentType, validateContentType, validateFileSize, validateMode, generateKey } from '../utils/validate'

/**
 * POST /api/upload
 *
 * 上传文件到 S3（或兼容服务：MinIO / Cloudflare R2 等）— API 中转模式
 *
 * 消费者需在上层做认证鉴权拦截（如中间件 / 守护路由），
 * 本模块仅负责 S3 上传逻辑。
 *
 * 必需环境变量:
 *   S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET, S3_PUBLIC_URL
 *
 * 可选环境变量:
 *   S3_REGION (default: us-east-1), S3_ENDPOINT (S3 兼容服务)
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const uploadConfig = config.s3Upload || {}

  // --- mode 校查 ---
  const modeCheck = validateMode(uploadConfig.mode || 'both', 'api')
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

  // --- 解析 multipart 表单 ---
  const formData = await readMultipartFormData(event)
  if (!formData) {
    throw createError({ statusCode: 400, statusMessage: '未上传文件' })
  }

  const filePart = formData.find(part => part.name === 'file' && part.filename)
  if (!filePart || !filePart.data || !filePart.filename) {
    throw createError({ statusCode: 400, statusMessage: '未找到 file 字段，请确认 multipart 表单包含 name="file" 的文件部分' })
  }

  // --- 推断并校查 Content-Type ---
  const contentType = inferContentType(
    filePart.filename,
    filePart.headers?.['content-type'] || filePart.headers?.['Content-Type']
  )
  const typeCheck = validateContentType(contentType, allowedTypes)
  if (!typeCheck.valid) {
    throw createError({ statusCode: 400, statusMessage: typeCheck.error })
  }

  // --- 校查文件大小 ---
  const sizeCheck = validateFileSize(filePart.data.length, maxFileSize)
  if (!sizeCheck.valid) {
    throw createError({ statusCode: 400, statusMessage: sizeCheck.error })
  }

  // --- 生成 S3 key ---
  const key = generateKey(filePart.filename, keyPrefix)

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

  // --- 上传 ---
  await s3.send(new PutObjectCommand({
    Bucket: config.s3Bucket,
    Key: key,
    Body: filePart.data,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000'
  }))

  // --- 拼接公开 URL ---
  const baseUrl = (config.s3PublicUrl || '').replace(/\/$/, '')
  const url = `${baseUrl}/${key}`

  return { success: true, url, key, contentType, size: filePart.data.length }
})
