// import { Router, Request, Response } from 'express'

// const router = Router()

// router.post('/send', async (req: Request, res: Response) => {
//   const { meetingTitle, summary, actionItems, meetingId } = req.body

//   // Input validation
//   if (!meetingTitle || typeof meetingTitle !== 'string') {
//     return res.status(400).json({ error: 'meetingTitle is required and must be a string' })
//   }
//   if (!summary || typeof summary !== 'string') {
//     return res.status(400).json({ error: 'summary is required and must be a string' })
//   }
//   if (!Array.isArray(actionItems)) {
//     return res.status(400).json({ error: 'actionItems must be an array' })
//   }
//   if (!process.env.SLACK_WEBHOOK_URL) {
//     return res.status(500).json({ error: 'SLACK_WEBHOOK_URL not set in .env' })
//   }

//   const blocks: any[] = [
//     {
//       type: 'header',
//       text: { type: 'plain_text', text: `📋 Meeting Minutes: ${meetingTitle}`, emoji: true }
//     },
//     {
//       type: 'section',
//       text: { type: 'mrkdwn', text: `*📝 AI Summary*\n${summary || 'No summary available.'}` }
//     },
//     { type: 'divider' }
//   ]

//   if (actionItems && actionItems.length > 0) {
//     const lines = actionItems.map((item: any, i: number) => {
//       let line = `${i + 1}. ${item.task}`
//       if (item.assignee && item.assignee !== 'null') line += ` — 👤 ${item.assignee}`
//       if (item.deadline && item.deadline !== 'null') line += ` — 📅 ${item.deadline}`
//       return line
//     }).join('\n')

//     blocks.push({
//       type: 'section',
//       text: { type: 'mrkdwn', text: `*✅ Action Items (${actionItems.length})*\n${lines}` }
//     })
//     blocks.push({ type: 'divider' })
//   }

//   if (meetingId && process.env.FRONTEND_URL) {
//     blocks.push({
//       type: 'actions',
//       elements: [{
//         type: 'button',
//         text: { type: 'plain_text', text: '🔗 View in Notivo AI', emoji: true },
//         url: `${process.env.FRONTEND_URL}/meetings/${meetingId}`,
//         style: 'primary'
//       }]
//     } as any)
//   }

//   blocks.push({
//     type: 'context',
//     elements: [{
//       type: 'mrkdwn',
//       text: `Sent by *Notivo AI* • ${new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}`
//     }]
//   } as any)

//   try {
//     // Timeout to prevent hanging
//     const controller = new AbortController()
//     const timeout = setTimeout(() => controller.abort(), 10000)

//     const response = await fetch(process.env.SLACK_WEBHOOK_URL, {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({
//         blocks,
//         text: `Meeting minutes: ${meetingTitle}`
//       }),
//       signal: controller.signal
//     })

//     clearTimeout(timeout)

//     if (!response.ok) {
//       const errText = await response.text()
//       throw new Error(`Slack error ${response.status}: ${errText}`)
//     }

//     return res.json({ success: true })
//   } catch (err: any) {
//     if (err.name === 'AbortError') {
//       console.error('[Slack] Request timed out')
//       return res.status(504).json({ error: 'Slack webhook request timed out' })
//     }
//     console.error('[Slack] Send failed:', err.message)
//     return res.status(500).json({ error: err.message })
//   }
// })

// export default router

import { Router, Request, Response } from 'express'
import https from 'https'

const router = Router()

router.post('/', async (req: Request, res: Response) => {
  const { id, title, summary, actionItems } = req.body
  const webhookUrl = process.env.SLACK_WEBHOOK_URL

  if (!webhookUrl) {
    return res.status(400).json({ error: 'Slack webhook not configured' })
  }

  const tasks = (actionItems || []).slice(0, 5)
    .map((a: any, i: number) => `${i + 1}. ${a.task}${a.assignee ? ` _(${a.assignee})_` : ''}`)
    .join('\n')

  const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173'

  const payload = JSON.stringify({
    blocks: [
      {
        type: 'header',
        text: { type: 'plain_text', text: '✅ Meeting Minutes Ready — MeetMin AI' }
      },
      {
        type: 'section',
        text: { type: 'mrkdwn', text: `*${title}*` }
      },
      {
        type: 'section',
        text: { type: 'mrkdwn', text: `*📋 Summary:*\n${summary || 'No summary available'}` }
      },
      tasks ? {
        type: 'section',
        text: { type: 'mrkdwn', text: `*🎯 Action Items:*\n${tasks}` }
      } : null,
      {
        type: 'actions',
        elements: [{
          type: 'button',
          text: { type: 'plain_text', text: 'View Full Minutes →' },
          url: `${appUrl}/meetings/${id}`,
          style: 'primary'
        }]
      }
    ].filter(Boolean)
  })

  try {
    await new Promise<void>((resolve, reject) => {
      const url = new URL(webhookUrl)
      const options = {
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload)
        }
      }
      const reqHttp = https.request(options, (resHttp) => {
        let data = ''
        resHttp.on('data', chunk => data += chunk)
        resHttp.on('end', () => {
          if (resHttp.statusCode === 200) resolve()
          else reject(new Error(`Slack returned ${resHttp.statusCode}: ${data}`))
        })
      })
      reqHttp.on('error', reject)
      reqHttp.write(payload)
      reqHttp.end()
    })

    res.json({ success: true })
  } catch (err: any) {
    console.error('Slack error:', err.message)
    res.status(500).json({ error: err.message })
  }
})

export default router