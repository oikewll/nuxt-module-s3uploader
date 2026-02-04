<template>
  <div class="demo">
    <h1>nuxt-s3-upload Demo</h1>

    <!-- 模式切换 -->
    <div class="mode-toggle">
      <label>
        <input v-model="mode" type="radio" value="api" /> API 中转上传
      </label>
      <label>
        <input v-model="mode" type="radio" value="direct" /> Presigned URL 直传
      </label>
    </div>

    <!-- 文件选择 -->
    <div class="upload-area">
      <input
        ref="fileInput"
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        @change="onFileChange"
      />
      <div v-if="preview" class="preview">
        <img :src="preview" alt="预览" />
      </div>
    </div>

    <!-- 上传按钮 -->
    <button :disabled="!selectedFile || uploading" @click="upload">
      {{ uploading ? '上传中...' : '上传' }}
    </button>

    <!-- 状态展示 -->
    <div v-if="result" class="result">
      <h3>✅ 上传成功</h3>
      <p><strong>公开地址:</strong> <a :href="result.url || result.publicUrl" target="_blank">{{ result.url || result.publicUrl }}</a></p>
      <p><strong>S3 Key:</strong> {{ result.key }}</p>
      <p v-if="result.size"><strong>大小:</strong> {{ (result.size / 1024).toFixed(1) }} KB</p>
      <p v-if="result.expiresIn"><strong>签名过期:</strong> {{ result.expiresIn }}s</p>
      <pre>{{ JSON.stringify(result, null, 2) }}</pre>
    </div>

    <div v-if="error" class="error">
      <h3>❌ 上传失败</h3>
      <p>{{ error }}</p>
    </div>

    <!-- 当前配置信息 -->
    <div class="info">
      <h3>当前配置</h3>
      <pre>mode: {{ mode }}
端点: {{ mode === 'api' ? 'POST /api/upload (multipart)' : 'POST /api/upload/presign → PUT presignedUrl' }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const mode = ref<'api' | 'direct'>('api')
const selectedFile = ref<File | null>(null)
const preview = ref<string | null>(null)
const uploading = ref(false)
const result = ref<any>(null)
const error = ref<string | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

function onFileChange (e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  selectedFile.value = file
  result.value = null
  error.value = null

  // 本地预览
  const reader = new FileReader()
  reader.onload = (ev) => { preview.value = ev.target?.result as string }
  reader.readAsDataURL(file)
}

async function upload () {
  if (!selectedFile.value) return
  uploading.value = true
  result.value = null
  error.value = null

  try {
    if (mode.value === 'api') {
      await uploadViaAPI(selectedFile.value)
    } else {
      await uploadDirect(selectedFile.value)
    }
  } catch (e: any) {
    error.value = e.message || String(e)
  } finally {
    uploading.value = false
  }
}

// --- API 中转上传 ---
async function uploadViaAPI (file: File) {
  const formData = new FormData()
  formData.append('file', file)

  const res = await $fetch('/api/upload', {
    method: 'POST',
    body: formData
  })
  result.value = res
}

// --- Presigned URL 直传 ---
async function uploadDirect (file: File) {
  // Step 1: 请求签名
  const signRes = await $fetch<{ presignedUrl: string; key: string; publicUrl: string; expiresIn: number }>('/api/upload/presign', {
    method: 'POST',
    body: {
      filename: file.name,
      contentType: file.type,
      size: file.size
    }
  })

  // Step 2: 直接 PUT 到 S3
  await fetch(signRes.presignedUrl, {
    method: 'PUT',
    body: file,
    headers: {
      'Content-Type': file.type
    }
  })

  result.value = {
    publicUrl: signRes.publicUrl,
    key: signRes.key,
    expiresIn: signRes.expiresIn
  }
}
</script>

<style scoped>
.demo {
  max-width: 600px;
  margin: 40px auto;
  padding: 0 20px;
  font-family: system-ui, sans-serif;
}
h1 { color: #333; }
.mode-toggle { margin: 16px 0; display: flex; gap: 24px; }
.mode-toggle label { cursor: pointer; }
.upload-area { margin: 16px 0; }
.preview img { max-width: 200px; max-height: 200px; border: 1px solid #ddd; border-radius: 8px; }
button {
  background: #4f46e5; color: #fff; border: none;
  padding: 10px 24px; border-radius: 6px; cursor: pointer; font-size: 16px;
}
button:disabled { opacity: 0.5; cursor: not-allowed; }
button:hover:not(:disabled) { background: #4338ca; }
.result { margin-top: 24px; padding: 16px; background: #f0fdf4; border-radius: 8px; }
.result pre { background: #e2e8f0; padding: 10px; border-radius: 6px; font-size: 13px; overflow-x: auto; }
.error { margin-top: 24px; padding: 16px; background: #fef2f2; border-radius: 8px; color: #dc2626; }
.info { margin-top: 32px; padding: 16px; background: #f1f5f9; border-radius: 8px; }
.info pre { font-size: 14px; color: #475569; }
</style>
