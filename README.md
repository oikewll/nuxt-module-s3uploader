# nuxt-s3-upload

Nuxt module for S3 file uploads. 支持 API 中转上传和 presigned URL 直传，可配置切换。兼容 S3 兼容服务（MinIO / Cloudflare R2 / 腾讯云 COS 等）。

## 功能

- 📤 **API 上传** — 文件经 server 中转上传到 S3（适合小文件 / 需服务端处理场景）
- 🚀 **直传 (Presigned URL)** — 客户端直接 PUT 到 S3，server 仅生成签名（适合大文件，减轻 server 负载）
- 🔧 可配置文件类型、大小限制、key 前缀、上传模式
- ☁️ S3 兼容服务开箱可用（MinIO, Cloudflare R2, 腾讯云 COS…）
- 🔐 认证交由消费者处理（中间件 / 守护路由），上传逻辑解耦
- 🪶 仅依赖 `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`

## 安装

```bash
npm install nuxt-s3-upload
# 或
pnpm add nuxt-s3-upload
```

## 配置

### 1. 环境变量 (`.env`)

```env
S3_ACCESS_KEY_ID=your-access-key
S3_SECRET_ACCESS_KEY=your-secret-key
S3_BUCKET=your-bucket
S3_REGION=us-east-1
S3_PUBLIC_URL=https://your-bucket.s3.amazonaws.com

# S3 兼容服务（可选）
S3_ENDPOINT=http://localhost:9000
```

### 2. nuxt.config.ts

```ts
export default defineNuxtConfig({
  modules: ['nuxt-s3-upload'],

  s3Upload: {
    mode: 'both',              // 'api' | 'direct' | 'both'
    allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    maxFileSize: 10 * 1024 * 1024, // 10MB
    keyPrefix: 'uploads/',         // S3 对象 key 前缀
    presignExpires: 300            // presigned URL 过期时间（秒），仅 direct/both 模式
  }
})
```

### mode 配置说明

| mode | `POST /api/upload` | `POST /api/upload/presign` | 适用场景 |
|------|:--:|:--:|------|
| `api` | ✅ | ❌ | 小文件、需服务端处理 |
| `direct` | ❌ | ✅ | 大文件、减轻 server 负载 |
| `both` | ✅ | ✅ | 由客户端灵活选择 |

---

## 使用

### 模式一：API 上传（server 中转）

```ts
// POST /api/upload
async function uploadViaAPI(file: File) {
  const formData = new FormData()
  formData.append('file', file)

  const res = await $fetch('/api/upload', {
    method: 'POST',
    body: formData
  })

  console.log('上传地址:', res.url)
  // res.url         — 公开访问 URL
  // res.key         — S3 对象 key
  // res.contentType — MIME type
  // res.size        — 文件大小（字节）
}
```

### 模式二：直传（Presigned URL）

```ts
// Step 1: 请求 presigned URL
async function uploadDirect(file: File) {
  const { presignedUrl, key, publicUrl } = await $fetch('/api/upload/presign', {
    method: 'POST',
    body: {
      filename: file.name,
      contentType: file.type,
      size: file.size        // 可选，服务端预校查大小
    }
  })

  // Step 2: 直接 PUT 到 S3
  await fetch(presignedUrl, {
    method: 'PUT',
    body: file,
    headers: {
      'Content-Type': file.type
    }
  })

  console.log('上传地址:', publicUrl)
  // publicUrl — 上传后的公开访问地址
  // key      — S3 对象 key
}
```

### 加认证（消费者侧）

本模块不内置认证，请自行在上层添加守护：

```ts
// server/middleware/auth-upload.ts
export default defineEventHandler((event) => {
  const url = getRequestURL(event).pathname
  if (url === '/api/upload' || url === '/api/upload/presign') {
    const token = getCookie(event, 'auth-token')
    if (!token) {
      throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
    }
  }
})
```

---

## 配置项

| 选项 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `mode` | `'api' \| 'direct' \| 'both'` | `'both'` | 上传模式 |
| `allowedTypes` | `string[]` | `['image/jpeg','image/png','image/gif','image/webp']` | 允许上传的 MIME 类型 |
| `maxFileSize` | `number` | `10485760` (10MB) | 最大文件大小（字节） |
| `keyPrefix` | `string` | `'uploads/'` | S3 对象 key 前缀 |
| `presignExpires` | `number` | `300` (5min) | Presigned URL 过期时间（秒） |

---

## 响应格式

### API 上传 — `POST /api/upload`

```json
{
  "success": true,
  "url": "https://your-bucket.s3.amazonaws.com/uploads/uuid.jpg",
  "key": "uploads/uuid.jpg",
  "contentType": "image/jpeg",
  "size": 102400
}
```

### 直传签名 — `POST /api/upload/presign`

```json
{
  "presignedUrl": "https://your-bucket.s3.amazonaws.com/uploads/uuid.jpg?X-Amz-...",
  "key": "uploads/uuid.jpg",
  "publicUrl": "https://your-bucket.s3.amazonaws.com/uploads/uuid.jpg",
  "contentType": "image/jpeg",
  "expiresIn": 300
}
```

---

## License

MIT
