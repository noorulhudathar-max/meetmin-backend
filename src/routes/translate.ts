// import { Router, Request, Response } from 'express'
// import Groq from 'groq-sdk'

// const router = Router()

// router.post('/', async (req: Request, res: Response) => {
//   const { text, targetLanguage } = req.body
//   if (!text || !targetLanguage) {
//     return res.status(400).json({ error: 'text and targetLanguage required' })
//   }

//   const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

//   try {
//     const completion = await groq.chat.completions.create({
//       model: 'llama-3.3-70b-versatile',
//       messages: [
//         {
//           role: 'system',
//           content: `You are a professional translator specializing in South Asian languages.
// The text may contain a mix of Hindi (Devanagari script), Urdu, Roman Urdu, or English.
// Your job is to translate everything into ${targetLanguage}.

// Rules:
// - Read Devanagari (Hindi) script and translate it correctly
// - Read Roman Urdu/Hindi and translate it correctly
// - Keep names of people and places as they are
// - If translating to Roman Urdu, write natural Pakistani conversational Urdu using English letters
//   Example: "yeh acha nahi tha", "mujhe nahi pata", "ap kaise hain", "meeting mein yeh faisla hua"
// - If translating to English, write clear natural English
// - Translate the full text completely, do not skip any part
// - Return ONLY the translated text, no explanations, no notes`
//         },
//         { role: 'user', content: text }
//       ],
//       temperature: 0.2,
//       max_tokens: 2000,
//     })
//     const translation = completion.choices[0].message.content || ''
//     res.json({ translation })
//   } catch (err: any) {
//     console.error('Translation error:', err.message)
//     res.status(500).json({ error: 'Translation failed' })
//   }
// })

// export default router

// server/routes/translate.ts
// FIXED: handles both POST / and POST /:lang so neither URL 404s

import { Router, Request, Response } from 'express'
import Groq from 'groq-sdk'

const router = Router()

// ── shared handler ─────────────────────────────────────────────────────────
async function handleTranslate(req: Request, res: Response) {
  // Support both call styles:
  //   POST /api/translate        { text, targetLanguage: 'English' }   ← old frontend
  //   POST /api/translate/ur     { text }                               ← new frontend (lang in URL)
  //   POST /api/translate/en     { text }

  const langParam = (req.params as any).lang as string | undefined

  // Resolve targetLanguage from URL param OR body
  let targetLanguage: string = req.body.targetLanguage || ''

  if (langParam) {
    const langMap: Record<string, string> = {
      ur: 'Urdu (Roman Urdu script, e.g. "yeh meeting mein hua", "faisla yeh tha")',
      en: 'English',
    }
    targetLanguage = langMap[langParam.toLowerCase()] || langParam
  }

  const { text } = req.body

  if (!text) {
    return res.status(400).json({ error: 'text is required' })
  }
  if (!targetLanguage) {
    return res.status(400).json({ error: 'targetLanguage required (in body or URL param: /ur or /en)' })
  }

  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

  try {
    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: `You are a professional translator specialising in South Asian languages.
The text may contain Hindi (Devanagari script), Urdu, Roman Urdu, or English mixed together.

Your job: translate everything into ${targetLanguage}.

Rules:
- Read Devanagari (Hindi) script and translate it correctly
- Read Roman Urdu/Hindi and translate it correctly
- Keep names of people and places unchanged
- If translating to Roman Urdu: write natural Pakistani conversational Urdu using English letters
  Example: "yeh acha nahi tha", "mujhe nahi pata", "meeting mein yeh faisla hua"
- If translating to English: write clear, natural English
- Translate the FULL text — do not skip any part
- Return ONLY the translated text, no explanations, no notes, no preamble`
        },
        { role: 'user', content: text }
      ],
      temperature: 0.2,
      max_tokens: 4000,
    })

    const translation = completion.choices[0]?.message?.content?.trim() || ''
    res.json({ translation })
  } catch (err: any) {
    console.error('[translate] Error:', err.message)
    res.status(500).json({ error: 'Translation failed: ' + err.message })
  }
}

// Handle both routes
router.post('/',     handleTranslate)   // POST /api/translate
router.post('/:lang', handleTranslate)  // POST /api/translate/ur  or  /api/translate/en

export default router