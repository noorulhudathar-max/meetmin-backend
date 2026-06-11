// import { Router, Request, Response } from 'express'
// import Groq from 'groq-sdk'
// import { createClient } from '@supabase/supabase-js'

// const router = Router()

// router.post('/', async (req: Request, res: Response) => {
//   const { question, meetingId, allMeetings } = req.body

//   if (!question) {
//     return res.status(400).json({ error: 'question is required' })
//   }

//   const supabase = createClient(
//     process.env.SUPABASE_URL!,
//     process.env.SUPABASE_SERVICE_ROLE_KEY!
//   )
//   const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

//   try {
//     let context = ''

//     if (meetingId) {
//       const { data: meeting } = await supabase
//         .from('meetings')
//         .select('title, date, summary, transcript, action_items')
//         .eq('id', meetingId)
//         .single()

//       if (meeting) {
//         context = `
// Meeting Title: ${meeting.title}
// Date: ${meeting.date}
// Summary: ${meeting.summary}
// Action Items: ${JSON.stringify(meeting.action_items)}
// Full Transcript: ${meeting.transcript?.substring(0, 8000)}
//         `
//       }
//     } else if (allMeetings) {
//       const { data: meetings } = await supabase
//         .from('meetings')
//         .select('title, date, summary, action_items')
//         .eq('status', 'done')
//         .order('date', { ascending: false })
//         .limit(10)

//       if (meetings) {
//         context = meetings.map(m => `
// Meeting: ${m.title}
// Date: ${m.date}
// Summary: ${m.summary}
// Action Items: ${JSON.stringify(m.action_items)}
//         `).join('\n---\n')
//       }
//     }

//     const completion = await groq.chat.completions.create({
//       model: 'llama-3.3-70b-versatile',
//       messages: [
//         {
//           role: 'system',
//           content: `You are an intelligent meeting assistant for MeetMin AI, built for Pakistani businesses.
// You help users understand their meetings, make decisions, and extract insights.

// You can:
// - Answer questions about meeting content
// - Summarize key points clearly
// - Compare multiple meetings
// - Identify trends and patterns
// - Help with decision making
// - Suggest follow-up action items
// - Provide analytics and insights
// - Format data as tables when helpful
// - Reply in Roman Urdu if the user asks in Urdu/Roman Urdu

// Meeting Context:
// ${context || 'No specific meeting selected. Answer based on general knowledge.'}

// Rules:
// - Be concise, friendly and helpful
// - Use bullet points for lists
// - Use markdown tables for comparisons
// - Always be professional
// - If asked about graphs, describe the data in a structured clear way
// - If the user writes in Roman Urdu or Urdu, reply in Roman Urdu
// - If you don't know something from the context, honestly say so`
//         },
//         { role: 'user', content: question }
//       ],
//       temperature: 0.4,
//       max_tokens: 1500,
//     })

//     const answer = completion.choices[0].message.content || ''
//     res.json({ answer })
//   } catch (err: any) {
//     console.error('Chat error:', err.message)
//     res.status(500).json({ error: 'Chat failed: ' + err.message })
//   }
// })

// export default router

import { Router, Request, Response } from 'express'
import Groq from 'groq-sdk'
import { createClient } from '@supabase/supabase-js'

const router = Router()

router.post('/', async (req: Request, res: Response) => {
  const { question, meetingId, allMeetings } = req.body

  if (!question) {
    return res.status(400).json({ error: 'question is required' })
  }

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

  try {
    let context = ''

    if (meetingId) {
      const { data: meeting } = await supabase
        .from('meetings')
        .select('title, date, summary, transcript, action_items')
        .eq('id', meetingId)
        .single()

      if (meeting) {
        context = `
Meeting Title: ${meeting.title}
Date: ${meeting.date}
Summary: ${meeting.summary}
Action Items: ${JSON.stringify(meeting.action_items)}
Transcript: ${meeting.transcript?.substring(0, 6000)}
        `
      }
    } else if (allMeetings) {
      const { data: meetings } = await supabase
        .from('meetings')
        .select('title, date, summary, action_items')
        .eq('status', 'done')
        .order('date', { ascending: false })
        .limit(10)

      if (meetings) {
        context = meetings.map(m => `
Meeting: ${m.title}
Date: ${m.date}
Summary: ${m.summary}
Action Items: ${JSON.stringify(m.action_items)}
        `).join('\n---\n')
      }
    }

    const systemPrompt = `You are an intelligent meeting assistant for MeetMin AI, built for Pakistani businesses.
You help users understand meetings, make decisions, and create visual data representations.

Meeting Context (use ONLY if user asks about meetings, otherwise use data from their question):
${context || 'No specific meeting selected.'}

PRIORITY RULE: If the user provides specific data in their question (like numbers, values, labels), use THAT data for charts. Only use meeting context if user specifically asks about their meetings.

YOU MUST ALWAYS respond with ONLY a valid JSON object. No text before or after the JSON.

Response format:
{
  "answer": "your markdown text response here",
  "visualizations": []
}

When user asks for charts, graphs, tables or data visualization, add to visualizations array:

For BAR chart:
{"type":"bar","title":"Title","description":"brief info","data":[{"name":"Label1","value":20,"color":"#6457F9"},{"name":"Label2","value":50,"color":"#22C55E"}],"xKey":"name","yKey":"value"}

For LINE chart:
{"type":"line","title":"Title","description":"brief info","data":[{"name":"Week1","value":100},{"name":"Week2","value":120}],"xKey":"name","yKey":"value"}

For PIE chart:
{"type":"pie","title":"Title","description":"brief info","data":[{"name":"Category1","value":40,"color":"#6457F9"},{"name":"Category2","value":60,"color":"#22C55E"}],"xKey":"name","yKey":"value"}

For TABLE:
{"type":"table","title":"Title","description":"brief info","columns":["Column1","Column2","Column3"],"rows":[["row1col1","row1col2","row1col3"],["row2col1","row2col2","row2col3"]]}

RULES:
- Return ONLY JSON, nothing else
- Always include "answer" and "visualizations" keys
- Use markdown in answer: **bold**, bullet points with -
- Include multiple visualizations if helpful
- Reply in Roman Urdu if user writes in Urdu/Roman Urdu
- For decisions give clear actionable recommendations
- Data array needs minimum 2 items for charts
- Use these colors: #6457F9, #22C55E, #F59E0B, #EF4444, #3B82F6, #EC4899, #8B5CF6, #14B8A6`

    console.log(`🤖 Groq processing: "${question.substring(0, 60)}..."`)

    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: question }
      ],
      temperature: 0.3,
      max_tokens: 2000,
      response_format: { type: 'json_object' }
    })

    const rawContent = completion.choices[0].message.content || '{}'
    console.log(`✅ Groq responded`)

    let parsed: { answer: string; visualizations: any[] }
    try {
      parsed = JSON.parse(rawContent)
      if (!parsed.answer) parsed.answer = 'Here is your response.'
      if (!parsed.visualizations) parsed.visualizations = []
    } catch {
      parsed = { answer: rawContent, visualizations: [] }
    }
console.log('📊 Parsed response:', JSON.stringify(parsed, null, 2))
    res.json(parsed)
  } catch (err: any) {
    console.error('Chat error:', err.message)
    res.status(500).json({ error: 'Chat failed: ' + err.message })
  }
})

export default router