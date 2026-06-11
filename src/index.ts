
// import 'dotenv/config'
// import express from 'express'
// import cors from 'cors'
// import slackRouter from './routes/slack'
// import chatRouter from './routes/chat'
// import transcribeRouter from './routes/transcribe'
// import translateRouter from './routes/translate'

// const app = express()
// const PORT = process.env.PORT || 3000

// // CORS — restrict to your frontend URL
// app.use(cors({
//   origin: process.env.FRONTEND_URL || 'http://localhost:5173',
//   methods: ['GET', 'POST'],
//   allowedHeaders: ['Content-Type', 'Authorization'],
// }))

// app.use(express.json({ limit: '10mb' }))

// // ✅ Health check endpoint
// app.get('/health', (_req, res) => {
//   res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() })
// })

// // Routes
// app.use('/api/slack', slackRouter)
// app.use('/api/chat', chatRouter)
// app.use('/api/transcribe', transcribeRouter)
// app.use('/api/translate', translateRouter)

// app.listen(PORT, () => {
//   console.log(`Server running on port ${PORT}`)
// })

import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import transcribeRouter from './routes/transcribe'
import translateRouter from './routes/translate'
import chatRouter from './routes/chat'

const app = express()
const PORT = process.env.PORT || 3000

// ─── CORS ────────────────────────────────────────────────────────────────────
// Allow both localhost and 127.0.0.1 variants on all common dev ports
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (Postman, curl, mobile apps)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true)
      }
      console.warn(`⛔ CORS blocked: ${origin}`)
      callback(new Error(`CORS not allowed for origin: ${origin}`))
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
)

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
  console.log(`✅ CORS allowed origins: ${allowedOrigins.join(', ')}`)

})