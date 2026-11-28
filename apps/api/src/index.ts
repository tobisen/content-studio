import 'dotenv/config'
import { createApp } from './app.js'
import { parseEnv } from './env.js'
// Validate before binding a socket. Configuration errors never print values.
const env = parseEnv(process.env)
const app = createApp(env)
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    void app.close()
  })
try {
  await app.listen({ host: env.API_HOST, port: env.API_PORT })
} catch (error) {
  app.log.error(error)
  process.exitCode = 1
}
