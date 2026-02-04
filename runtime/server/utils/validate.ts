import path from 'path'

export const EXT_MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
}

export interface ValidationResult {
  valid: boolean
  error?: string
  contentType?: string
}

/**
 * 根据文件名推断 contentType（优先使用传入值，fallback 按后缀推断）
 */
export function inferContentType (filename: string, explicitType?: string): string {
  if (explicitType) return explicitType
  const ext = path.extname(filename).toLowerCase()
  return EXT_MIME_MAP[ext] || 'application/octet-stream'
}

/**
 * 校查文件类型是否在允许列表中
 */
export function validateContentType (contentType: string, allowedTypes: string[]): ValidationResult {
  if (!allowedTypes.includes(contentType)) {
    return {
      valid: false,
      error: `不支持的文件类型 "${contentType}"，允许类型: ${allowedTypes.join(', ')}`
    }
  }
  return { valid: true, contentType }
}

/**
 * 校查文件大小是否超限
 */
export function validateFileSize (size: number, maxFileSize: number): ValidationResult {
  if (size > maxFileSize) {
    return {
      valid: false,
      error: `文件大小超限 (${(size / 1024 / 1024).toFixed(2)}MB)，最大 ${(maxFileSize / 1024 / 1024).toFixed(0)}MB`
    }
  }
  return { valid: true }
}

/**
 * 校查 mode 是否允许对应端点
 * @param mode   当前配置的 mode
 * @param endpoint 'api' | 'presign'
 */
export function validateMode (mode: string, endpoint: 'api' | 'presign'): ValidationResult {
  if (endpoint === 'api' && mode === 'direct') {
    return {
      valid: false,
      error: 'API 上传模式已关闭，当前 mode: direct。请使用 POST /api/upload/presign 获取直传地址'
    }
  }
  if (endpoint === 'presign' && mode === 'api') {
    return {
      valid: false,
      error: 'Presign 模式已关闭，当前 mode: api。请使用 POST /api/upload 进行 API 上传'
    }
  }
  return { valid: true }
}

/**
 * 生成 S3 对象 key
 */
export function generateKey (filename: string, keyPrefix: string, uuid?: string): string {
  const ext = path.extname(filename)
  const id = uuid || crypto.randomUUID()
  return `${keyPrefix}${id}${ext}`
}
