import { describe, it, expect } from 'vitest'
import {
  inferContentType,
  validateContentType,
  validateFileSize,
  validateMode,
  generateKey
} from '../runtime/server/utils/validate'

// ---------- inferContentType ----------
describe('inferContentType', () => {
  it('uses explicit contentType when provided', () => {
    expect(inferContentType('photo.png', 'image/jpeg')).toBe('image/jpeg')
  })

  it('infers from .jpg extension', () => {
    expect(inferContentType('avatar.jpg')).toBe('image/jpeg')
  })

  it('infers from .jpeg extension', () => {
    expect(inferContentType('avatar.jpeg')).toBe('image/jpeg')
  })

  it('infers from .png extension', () => {
    expect(inferContentType('screenshot.PNG')).toBe('image/png')
  })

  it('infers from .gif extension', () => {
    expect(inferContentType('anim.gif')).toBe('image/gif')
  })

  it('infers from .webp extension', () => {
    expect(inferContentType('photo.webp')).toBe('image/webp')
  })

  it('infers from .pdf extension', () => {
    expect(inferContentType('doc.pdf')).toBe('application/pdf')
  })

  it('infers from .mp4 extension', () => {
    expect(inferContentType('video.mp4')).toBe('video/mp4')
  })

  it('falls back to application/octet-stream for unknown extension', () => {
    expect(inferContentType('data.xyz')).toBe('application/octet-stream')
  })

  it('falls back for file with no extension', () => {
    expect(inferContentType('noext')).toBe('application/octet-stream')
  })
})

// ---------- validateContentType ----------
describe('validateContentType', () => {
  const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

  it('passes for allowed type', () => {
    const res = validateContentType('image/png', allowed)
    expect(res.valid).toBe(true)
    expect(res.contentType).toBe('image/png')
  })

  it('fails for disallowed type', () => {
    const res = validateContentType('text/plain', allowed)
    expect(res.valid).toBe(false)
    expect(res.error).toContain('text/plain')
    expect(res.error).toContain('image/jpeg')
  })

  it('fails for application/octet-stream when not in allowed list', () => {
    const res = validateContentType('application/octet-stream', allowed)
    expect(res.valid).toBe(false)
  })

  it('passes when allowed list is expanded', () => {
    const res = validateContentType('application/pdf', [...allowed, 'application/pdf'])
    expect(res.valid).toBe(true)
  })
})

// ---------- validateFileSize ----------
describe('validateFileSize', () => {
  const maxSize = 10 * 1024 * 1024 // 10MB

  it('passes when size is under limit', () => {
    const res = validateFileSize(5 * 1024 * 1024, maxSize)
    expect(res.valid).toBe(true)
  })

  it('passes when size equals limit exactly', () => {
    const res = validateFileSize(maxSize, maxSize)
    expect(res.valid).toBe(true)
  })

  it('fails when size exceeds limit', () => {
    const res = validateFileSize(maxSize + 1, maxSize)
    expect(res.valid).toBe(false)
    expect(res.error).toContain('超限')
    expect(res.error).toContain('10MB')
  })

  it('fails for very large file', () => {
    const res = validateFileSize(100 * 1024 * 1024, maxSize) // 100MB
    expect(res.valid).toBe(false)
    expect(res.error).toContain('100.00MB')
  })

  it('passes for zero-size file', () => {
    const res = validateFileSize(0, maxSize)
    expect(res.valid).toBe(true)
  })
})

// ---------- validateMode ----------
describe('validateMode', () => {
  it('[mode=api] allows api endpoint', () => {
    expect(validateMode('api', 'api').valid).toBe(true)
  })

  it('[mode=api] blocks presign endpoint', () => {
    const res = validateMode('api', 'presign')
    expect(res.valid).toBe(false)
    expect(res.error).toContain('mode: api')
  })

  it('[mode=direct] allows presign endpoint', () => {
    expect(validateMode('direct', 'presign').valid).toBe(true)
  })

  it('[mode=direct] blocks api endpoint', () => {
    const res = validateMode('direct', 'api')
    expect(res.valid).toBe(false)
    expect(res.error).toContain('mode: direct')
  })

  it('[mode=both] allows api endpoint', () => {
    expect(validateMode('both', 'api').valid).toBe(true)
  })

  it('[mode=both] allows presign endpoint', () => {
    expect(validateMode('both', 'presign').valid).toBe(true)
  })
})

// ---------- generateKey ----------
describe('generateKey', () => {
  it('generates key with correct prefix and extension', () => {
    const key = generateKey('photo.jpg', 'uploads/', 'test-uuid')
    expect(key).toBe('uploads/test-uuid.jpg')
  })

  it('preserves original extension case (lowered by path.extname)', () => {
    const key = generateKey('Photo.PNG', 'covers/', 'abc-123')
    expect(key).toBe('covers/abc-123.PNG')
  })

  it('uses custom keyPrefix', () => {
    const key = generateKey('img.webp', 'avatars/', 'id-1')
    expect(key).toBe('avatars/id-1.webp')
  })

  it('auto-generates uuid when not provided', () => {
    const key = generateKey('file.png', 'uploads/')
    expect(key).toMatch(/^uploads\/[a-f0-9\-]{36}\.png$/)
  })

  it('handles file with no extension', () => {
    const key = generateKey('noext', 'uploads/', 'id-x')
    expect(key).toBe('uploads/id-x')
  })

  it('handles nested filename (only last extname matters)', () => {
    const key = generateKey('backup.tar.gz', 'files/', 'id-y')
    expect(key).toBe('files/id-y.gz')
  })
})
