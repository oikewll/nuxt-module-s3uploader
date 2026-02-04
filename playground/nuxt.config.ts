import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const currentFilename = fileURLToPath(import.meta.url)
const currentDirname = dirname(currentFilename)

export default defineNuxtConfig({
  modules: [
    join(currentDirname, '../src/module')
  ],

  s3Upload: {
    mode: 'both',              // 'api' | 'direct' | 'both'
    allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    maxFileSize: 10 * 1024 * 1024,
    keyPrefix: 'uploads/',
    presignExpires: 300        // presigned URL 过期时间（秒）
  },

  // Playground 示例 — 替换为你自己的值
  runtimeConfig: {
    s3AccessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    s3Region: process.env.S3_REGION || 'us-east-1',
    s3Bucket: process.env.S3_BUCKET || '',
    s3Endpoint: process.env.S3_ENDPOINT || '',
    s3PublicUrl: process.env.S3_PUBLIC_URL || ''
  }
})
