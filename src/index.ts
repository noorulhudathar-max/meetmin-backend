import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import transcribeRouter from './routes/transcribe'
import translateRouter from './routes/translate'
import chatRouter from './routes/chat'
import slackRouter from './routes/slack'

const app = express()
const PORT = process.env.PORT || 3000

// ─── CORS ────────────────────────────────────────────────────────────────────
app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://your-app.vercel.app',
    /\.vercel\.app$/,
  ],
  credentials: true,
}))

// ─── MIDDLEWARE ───────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

// Request logger (dev only)
if (process.env.NODE_ENV !== 'production') {
  app.use((req, _res, next) => {
    console.log(`${req.method} ${req.path}`)
    next()
  })
}

// ─── HEALTH CHECK ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// ─── ROUTES ───────────────────────────────────────────────────────────────────
app.use('/api/transcribe', transcribeRouter)
app.use('/api/translate', translateRouter)
app.use('/api/chat', chatRouter)
app.use('/api/slack', slackRouter)
console.log(`Chat route registered at/api/chat`)

// ─── 404 HANDLER ─────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' })
})

// ─── GLOBAL ERROR HANDLER ────────────────────────────────────────────────────
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('❌ Unhandled error:', err.message)
  res.status(500).json({ error: err.message || 'Internal server error' })
})

// ─── START ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`)
})