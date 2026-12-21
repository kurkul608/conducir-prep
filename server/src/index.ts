import { buildApp } from './app.ts'

const port = Number(process.env.PORT ?? 3001)
const app = buildApp()
await app.listen({ port, host: '127.0.0.1' })
console.log(`API on http://127.0.0.1:${port}`)
