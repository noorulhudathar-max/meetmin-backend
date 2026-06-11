// import https from 'https'

// export const sendToSlack = async (
//   webhookUrl: string,
//   meetingTitle: string,
//   summary: string,
//   actionItems: any[],
//   meetingId: string
// ) => {
//   const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173'
//   const tasks = actionItems.slice(0, 5)
//     .map((a: any) => `• ${a.task}${a.assignee ? ` _(${a.assignee})_` : ''}`)
//     .join('\n')

//   const payload = JSON.stringify({
//     blocks: [
//       {
//         type: 'header',
//         text: { type: 'plain_text', text: '✅ Meeting Minutes Ready — MeetMin AI' }
//       },
//       {
//         type: 'section',
//         text: { type: 'mrkdwn', text: `*${meetingTitle}*` }
//       },
//       {
//         type: 'section',
//         text: { type: 'mrkdwn', text: `*Summary:*\n${summary}` }
//       },
//       actionItems.length > 0 ? {
//         type: 'section',
//         text: { type: 'mrkdwn', text: `*Action Items:*\n${tasks}` }
//       } : null,
//       {
//         type: 'actions',
//         elements: [{
//           type: 'button',
//           text: { type: 'plain_text', text: 'View Full Minutes' },
//           url: `${appUrl}/meetings/${meetingId}`,
//           style: 'primary'
//         }]
//       }
//     ].filter(Boolean)
//   })

//   return new Promise((resolve, reject) => {
//     const url = new URL(webhookUrl)
//     const options = {
//       hostname: url.hostname, path: url.pathname,
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json', 'Content-Length': payload.length }
//     }
//     const req = https.request(options, res => {
//       let data = ''
//       res.on('data', chunk => data += chunk)
//       res.on('end', () => resolve(data))
//     })
//     req.on('error', reject)
//     req.write(payload)
//     req.end()
//   })
// }

export async function sendToSlack(
  webhookUrl: string,
  meetingTitle: string,
  summary: string,
  actionItems: any[],
  meetingId?: string
): Promise<void> {
  const frontendUrl = process.env.FRONTEND_URL

  const blocks: any[] = [
    {
      type: 'header',
      text: { type: 'plain_text', text: `📋 Meeting Minutes: ${meetingTitle}`, emoji: true }
    },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: `*📝 AI Summary*\n${summary || 'No summary available.'}` }
    },
    { type: 'divider' }
  ]

  if (actionItems && actionItems.length > 0) {
    const lines = actionItems.map((item: any, i: number) => {
      let line = `${i + 1}. ${item.task}`
      if (item.assignee && item.assignee !== 'null') line += ` — 👤 ${item.assignee}`
      if (item.deadline && item.deadline !== 'null') line += ` — 📅 ${item.deadline}`
      return line
    }).join('\n')

    blocks.push({
      type: 'section',
      text: { type: 'mrkdwn', text: `*✅ Action Items (${actionItems.length})*\n${lines}` }
    })
    blocks.push({ type: 'divider' })
  }

  if (meetingId && frontendUrl) {
    blocks.push({
      type: 'actions',
      elements: [{
        type: 'button',
        text: { type: 'plain_text', text: '🔗 View in Notivo AI', emoji: true },
        url: `${frontendUrl}/meetings/${meetingId}`,
        style: 'primary'
      }]
    } as any)
  }

  blocks.push({
    type: 'context',
    elements: [{
      type: 'mrkdwn',
      text: `Sent by *Notivo AI* • ${new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}`
    }]
  } as any)

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10000)

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ blocks, text: `Meeting minutes: ${meetingTitle}` }),
      signal: controller.signal
    })
    clearTimeout(timeout)
    if (!response.ok) {
      const errText = await response.text()
      throw new Error(`Slack error ${response.status}: ${errText}`)
    }
  } catch (err: any) {
    clearTimeout(timeout)
    if (err.name === 'AbortError') throw new Error('Slack webhook request timed out')
    throw err
  }
}