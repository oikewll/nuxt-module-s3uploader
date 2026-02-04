import { defineBuildConfig } from 'unbuild'

export default defineBuildConfig({
  entries: [
    { input: 'src/module', name: 'index' }
  ],
  declaration: true,
  externals: [
    'nuxt',
    'vue',
    '@nuxt/kit',
    '@aws-sdk/client-s3',
    '@aws-sdk/s3-request-presigner',
    'h3',
    'crypto',
    'path'
  ],
  rollup: {
    emitCJS: true
  }
})
