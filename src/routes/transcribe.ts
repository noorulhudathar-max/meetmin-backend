// import { Router, Request, Response } from 'express'
// import Groq from 'groq-sdk'
// import https from 'https'
// import http from 'http'
// import fs from 'fs'
// import path from 'path'
// import os from 'os'
// import { createClient } from '@supabase/supabase-js'
// import { sendMeetingReadyEmail, sendFailedEmail } from '../lib/email'
// import { sendToSlack } from '../lib/slack'
// import ffmpeg from 'fluent-ffmpeg'
// import ffmpegInstaller from '@ffmpeg-installer/ffmpeg'

// ffmpeg.setFfmpegPath(ffmpegInstaller.path)

// const downloadFile = (url: string, dest: string): Promise<void> =>
//   new Promise((resolve, reject) => {
//     const file = fs.createWriteStream(dest)
//     const request = (requestUrl: string) => {
//       const protocol = requestUrl.startsWith('https') ? https : http
//       protocol.get(requestUrl, (res) => {
//         if (res.statusCode === 301 || res.statusCode === 302) {
//           file.close()
//           return request(res.headers.location!)
//         }
//         if (res.statusCode !== 200) {
//           reject(new Error(`Download failed: HTTP ${res.statusCode}`))
//           return
//         }
//         res.pipe(file)
//         file.on('finish', () => { file.close(); resolve() })
//       }).on('error', (err) => {
//         fs.unlink(dest, () => {})
//         reject(err)
//       })
//     }
//     request(url)
//   })

// const router = Router()

// router.post('/', async (req: Request, res: Response) => {
//   console.log('🔔 Transcribe route hit!', req.body)

//   // ✅ Create supabase with service role — bypasses RLS
//   const supabase = createClient(
//     process.env.SUPABASE_URL!,
//     process.env.SUPABASE_SERVICE_ROLE_KEY!,
//     {
//       auth: {
//         autoRefreshToken: false,
//         persistSession: false
//       }
//     }
//   )

//   // ✅ Debug key loading
//   console.log('🔑 SUPABASE_URL:', process.env.SUPABASE_URL?.substring(0, 30))
//   console.log('🔑 SERVICE_KEY loaded:', !!process.env.SUPABASE_SERVICE_ROLE_KEY)
//   console.log('🔑 KEY prefix:', process.env.SUPABASE_SERVICE_ROLE_KEY?.substring(0, 30))

//   const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
//   const { meetingId, fileUrl, fileName, language } = req.body

//   if (!meetingId || !fileUrl) {
//     return res.status(400).json({ error: 'meetingId and fileUrl required' })
//   }

//   res.json({ message: 'Processing started', meetingId })

//   const ext = fileName?.split('.').pop() || 'mp3'
//   const tempPath = path.join(os.tmpdir(), `${meetingId}.${ext}`)
//   const compressedPath = path.join(os.tmpdir(), `${meetingId}_compressed.mp3`)

//   try {
//     // ✅ Check update works immediately
//     const { error: statusError } = await supabase
//       .from('meetings')
//       .update({ status: 'processing' })
//       .eq('id', meetingId)
//     if (statusError) console.error('❌ Status update error:', statusError)
//     else console.log('✅ Status set to processing')

//     console.log(`📥 Downloading file...`)
//     let downloadUrl = fileUrl

//     try {
//       const urlParts = fileUrl.split('/recordings/')
//       if (urlParts[1]) {
//         const filePath = decodeURIComponent(urlParts[1].split('?')[0])
//         const { data: signedData } = await supabase
//           .storage.from('recordings').createSignedUrl(filePath, 3600)
//         if (signedData?.signedUrl) {
//           downloadUrl = signedData.signedUrl
//           console.log(`✅ Using signed URL`)
//         }
//       }
//     } catch {
//       console.log(`⚠️ Signed URL failed, trying public URL`)
//     }

//     await downloadFile(downloadUrl, tempPath)
//     console.log(`✅ File downloaded`)

//     console.log(`🗜 Compressing audio...`)
//     await new Promise<void>((resolve, reject) => {
//       ffmpeg(tempPath)
//         .toFormat('mp3')
//         .audioBitrate('64k')
//         .audioFrequency(16000)
//         .audioChannels(1)
//         .on('end', () => resolve())
//         .on('error', (err) => reject(err))
//         .save(compressedPath)
//     })
//     console.log(`✅ Audio compressed`)
//     if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath)

//     const stats = fs.statSync(compressedPath)
//     const fileSizeMB = stats.size / (1024 * 1024)
//     console.log(`📊 Compressed size: ${fileSizeMB.toFixed(2)} MB`)

//     let transcript = ''

//     if (fileSizeMB <= 24) {
//       console.log(`🎙 Transcribing... Language: ${language || 'auto'}`)
//       const transcription = await groq.audio.transcriptions.create({
//         file: fs.createReadStream(compressedPath),
//         model: 'whisper-large-v3',
//         ...(language && language !== 'auto' ? { language } : {})
//       })
//       transcript = transcription.text
//     } else {
//       console.log(`✂️ Splitting into chunks...`)
//       const chunkDuration = 600
//       const transcripts: string[] = []

//       const duration = await new Promise<number>((resolve, reject) => {
//         ffmpeg.ffprobe(compressedPath, (err, metadata) => {
//           if (err) reject(err)
//           else resolve(metadata.format.duration || 0)
//         })
//       })

//       const numChunks = Math.ceil(duration / chunkDuration)
//       console.log(`📊 Duration: ${Math.round(duration)}s, Chunks: ${numChunks}`)

//       for (let i = 0; i < numChunks; i++) {
//         const chunkPath = path.join(os.tmpdir(), `${meetingId}_chunk_${i}.mp3`)
//         await new Promise<void>((resolve, reject) => {
//           ffmpeg(compressedPath)
//             .setStartTime(i * chunkDuration)
//             .setDuration(chunkDuration)
//             .toFormat('mp3')
//             .on('end', () => resolve())
//             .on('error', (err) => reject(err))
//             .save(chunkPath)
//         })
//         console.log(`🎙 Chunk ${i + 1}/${numChunks}...`)
//         const chunkTranscription = await groq.audio.transcriptions.create({
//           file: fs.createReadStream(chunkPath),
//           model: 'whisper-large-v3',
//           ...(language && language !== 'auto' ? { language } : {})
//         })
//         transcripts.push(chunkTranscription.text)
//         fs.unlinkSync(chunkPath)
//       }
//       transcript = transcripts.join(' ')
//     }

//     if (fs.existsSync(compressedPath)) fs.unlinkSync(compressedPath)
//     console.log(`✅ Transcription done — ${transcript.length} chars`)

//     console.log(`🤖 Generating minutes with LLaMA...`)
//     const completion = await groq.chat.completions.create({
//       model: 'llama-3.3-70b-versatile',
//       messages: [
//         {
//           role: 'system',
//           content: `You are an expert meeting minutes generator for Pakistani and South Asian meetings.
// The transcript may be in Urdu, Hindi, English or a mix of these languages.
// Always write output in clear English.

// Respond ONLY with valid JSON, no extra text:
// {
//   "summary": "2-3 sentence summary in English",
//   "decisions": ["decision in English"],
//   "action_items": [{"task": "task in English", "assignee": "person name or null", "deadline": "deadline or null"}],
//   "topics": ["topic in English"]
// }`
//         },
//         { role: 'user', content: `Meeting transcript:\n\n${transcript}` }
//       ],
//       temperature: 0.3,
//     })

//     const raw = completion.choices[0].message.content || '{}'
//     const clean = raw.replace(/```json|```/g, '').trim()
//     console.log(`🤖 Raw LLaMA response:`, clean.substring(0, 200))
//     const minutes = JSON.parse(clean)
//     console.log(`✅ Minutes generated`)

//     // ✅ Save with full error logging
//     console.log('💾 Saving transcript and summary to DB...')
//     const { error: saveError } = await supabase
//       .from('meetings')
//       .update({
//         transcript,
//         summary: minutes.summary,
//         action_items: minutes.action_items,
//         status: 'done'
//       })
//       .eq('id', meetingId)

//     if (saveError) {
//       console.error('❌ SAVE ERROR:', JSON.stringify(saveError))
//       throw new Error('Failed to save transcript: ' + saveError.message)
//     }
//     console.log('✅ Transcript and summary saved to DB')

//     // ✅ Verify save worked
//     const { data: verify } = await supabase
//       .from('meetings')
//       .select('status, summary, transcript')
//       .eq('id', meetingId)
//       .single()
//     console.log('🔍 Verify save:', {
//       status: verify?.status,
//       hasSummary: !!verify?.summary,
//       transcriptLen: verify?.transcript?.length
//     })

//     // Save action items
//     if (minutes.action_items?.length > 0) {
//       const { data: meeting } = await supabase
//         .from('meetings').select('user_id').eq('id', meetingId).single()

//       const { error: aiError } = await supabase.from('action_items').insert(
//         minutes.action_items.map((item: any) => ({
//           meeting_id: meetingId,
//           user_id: meeting?.user_id,
//           task: item.task,
//           assignee: item.assignee || null,
//           deadline: item.deadline ? (() => {
//             try {
//               const d = new Date(item.deadline)
//               return isNaN(d.getTime()) ? null : d.toISOString()
//             } catch { return null }
//           })() : null,
//         }))
//       )
//       if (aiError) console.error('❌ Action items save error:', aiError)
//       else console.log('✅ Action items saved')
//     }

//     // Notifications
//     const { data: meetingData } = await supabase
//       .from('meetings')
//       .select('user_id, title, summary, action_items')
//       .eq('id', meetingId)
//       .single()

//     if (meetingData) {
//       try {
//         const { data: userData } = await supabase.auth.admin.getUserById(meetingData.user_id)
//         if (userData?.user?.email) {
//           await sendMeetingReadyEmail(
//             userData.user.email,
//             meetingData.title,
//             meetingId,
//             meetingData.summary || '',
//             meetingData.action_items?.length || 0
//           )
//           console.log('📧 Email sent')
//         }
//       } catch (e: any) { console.error('📧 Email failed:', e.message) }

//       if (process.env.SLACK_WEBHOOK_URL) {
//         try {
//           await sendToSlack(
//             process.env.SLACK_WEBHOOK_URL,
//             meetingData.title,
//             minutes.summary,
//             minutes.action_items || [],
//             meetingId
//           )
//           console.log('📢 Slack sent')
//         } catch (e: any) { console.error('📢 Slack failed:', e.message) }
//       }
//     }

//     console.log(`✅ Meeting ${meetingId} processed successfully`)

//   } catch (err: any) {
//     console.error('❌ Processing error:', err.message)
//     console.error('❌ Full error:', err)
//     if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath)
//     if (fs.existsSync(compressedPath)) fs.unlinkSync(compressedPath)

//     try {
//       const { data: meetingData } = await supabase
//         .from('meetings').select('user_id, title').eq('id', meetingId).single()
//       if (meetingData) {
//         const { data: userData } = await supabase.auth.admin.getUserById(meetingData.user_id)
//         if (userData?.user?.email) await sendFailedEmail(userData.user.email, meetingData.title)
//       }
//     } catch {}

//     await supabase.from('meetings').update({ status: 'failed' }).eq('id', meetingId)
//   }
// })

// export default router

import { Router, Request, Response } from 'express'
import Groq from 'groq-sdk'
import https from 'https'
import http from 'http'
import fs from 'fs'
import path from 'path'
import os from 'os'
import { createClient } from '@supabase/supabase-js'
import ffmpeg from 'fluent-ffmpeg'
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg'

ffmpeg.setFfmpegPath(ffmpegInstaller.path)

// ── helpers ────────────────────────────────────────────────────────────────

const downloadFile = (url: string, dest: string): Promise<void> =>
  new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest)
    const request = (requestUrl: string) => {
      const protocol = requestUrl.startsWith('https') ? https : http
      protocol.get(requestUrl, (res) => {
        if (res.statusCode === 301 || res.statusCode === 302) {
          file.close()
          return request(res.headers.location!)
        }
        if (res.statusCode !== 200) {
          reject(new Error(`Download failed: HTTP ${res.statusCode}`))
          return
        }
        res.pipe(file)
        file.on('finish', () => { file.close(); resolve() })
      }).on('error', (err) => {
        fs.unlink(dest, () => {})
        reject(err)
      })
    }
    request(url)
  })

// ── router ─────────────────────────────────────────────────────────────────

const router = Router()

router.post('/', async (req: Request, res: Response) => {
  console.log('🔔 Transcribe route hit!', req.body)

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

  const { meetingId, fileUrl, fileName, language } = req.body

  if (!meetingId || !fileUrl) {
    return res.status(400).json({ error: 'meetingId and fileUrl required' })
  }

  // Respond immediately so frontend isn't blocked
  res.json({ message: 'Processing started', meetingId })

  // Helper — update status + progress message in DB
  // Frontend listens to these changes via Supabase realtime
  // const setStatus = async (status: string, progress?: string) => {
  //   await supabase
  //     .from('meetings')
  //     .update({
  //       status,
  //       ...(progress !== undefined ? { progress_message: progress } : {})
  //     })
  //     .eq('id', meetingId)
  const setStatus = async (status: string, progress?: string) => {
  await supabase
    .from('meetings')
    .update({
      status,
      ...(progress !== undefined ? { progress_message: progress } : {})
    })
    .eq('id', meetingId)

    console.log(`📊 [${meetingId}] ${status}${progress ? ' — ' + progress : ''}`)
  }

  try {
    // ── Step 1: Downloading ────────────────────────────────────────────────
    await setStatus('processing', '📥 Downloading audio file...')

    const urlParts = fileUrl.split('/recordings/')
    const filePath = urlParts[1]

    const { data: signedData, error: signedError } = await supabase
      .storage.from('recordings').createSignedUrl(filePath, 3600)

    if (signedError || !signedData) throw new Error('Signed URL failed: ' + signedError?.message)

    const ext = fileName?.split('.').pop() || 'mp3'
    const tempPath = path.join(os.tmpdir(), `${meetingId}.${ext}`)
    const compressedPath = path.join(os.tmpdir(), `${meetingId}_compressed.mp3`)

    await downloadFile(signedData.signedUrl, tempPath)
    console.log('✅ File downloaded')

    // ── Step 2: Compressing ────────────────────────────────────────────────
    await setStatus('processing', '🗜 Compressing audio for faster processing...')

    await new Promise<void>((resolve, reject) => {
      ffmpeg(tempPath)
        .toFormat('mp3')
        .audioBitrate('64k')
        .audioFrequency(16000)
        .audioChannels(1)
        .on('end', () => resolve())
        .on('error', (err) => reject(err))
        .save(compressedPath)
    })

    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath)

    const stats = fs.statSync(compressedPath)
    const fileSizeMB = stats.size / (1024 * 1024)
    console.log(`📊 Compressed: ${fileSizeMB.toFixed(2)} MB`)

    // ── Step 3: Transcribing ───────────────────────────────────────────────
    await setStatus('processing', `🎙 Transcribing audio with Whisper AI... (${fileSizeMB.toFixed(1)} MB)`)

    let transcript = ''

    if (fileSizeMB <= 24) {
      const transcription = await groq.audio.transcriptions.create({
        file: fs.createReadStream(compressedPath),
        model: 'whisper-large-v3',
        ...(language && language !== 'auto' ? { language } : {})
      })
      transcript = transcription.text
    } else {
      // Large file — split into chunks
      const chunkDuration = 600
      const transcripts: string[] = []

      const duration = await new Promise<number>((resolve, reject) => {
        ffmpeg.ffprobe(compressedPath, (err, metadata) => {
          if (err) reject(err)
          else resolve(metadata.format.duration || 0)
        })
      })

      const numChunks = Math.ceil(duration / chunkDuration)
      await setStatus('processing', `🎙 Transcribing in ${numChunks} chunks (large file)...`)

      for (let i = 0; i < numChunks; i++) {
        const chunkPath = path.join(os.tmpdir(), `${meetingId}_chunk_${i}.mp3`)
        await new Promise<void>((resolve, reject) => {
          ffmpeg(compressedPath)
            .setStartTime(i * chunkDuration)
            .setDuration(chunkDuration)
            .toFormat('mp3')
            .on('end', () => resolve())
            .on('error', (err) => reject(err))
            .save(chunkPath)
        })

        await setStatus('processing', `🎙 Transcribing chunk ${i + 1} of ${numChunks}...`)

        const chunkTranscription = await groq.audio.transcriptions.create({
          file: fs.createReadStream(chunkPath),
          model: 'whisper-large-v3',
          ...(language && language !== 'auto' ? { language } : {})
        })
        transcripts.push(chunkTranscription.text)
        if (fs.existsSync(chunkPath)) fs.unlinkSync(chunkPath)
      }
      transcript = transcripts.join(' ')
    }

    if (fs.existsSync(compressedPath)) fs.unlinkSync(compressedPath)
    console.log(`✅ Transcription done — ${transcript.length} chars`)

    // ── Step 4: Generating minutes ─────────────────────────────────────────
    await setStatus('processing', '🤖 Generating meeting minutes with LLaMA AI...')

    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: `You are an expert meeting minutes generator for Pakistani and South Asian meetings.
The transcript may be in Urdu, Hindi, English or a mix.
Always write output in clear English.
Respond ONLY with valid JSON, no extra text:
{
  "summary": "2-3 sentence summary in English",
  "decisions": ["decision in English"],
  "action_items": [{"task": "task", "assignee": "name or null", "deadline": "deadline or null"}],
  "topics": ["topic in English"]
}`
        },
        { role: 'user', content: `Meeting transcript:\n\n${transcript}` }
      ],
      temperature: 0.3,
      response_format: { type: 'json_object' }
    })

    const raw = completion.choices[0].message.content || '{}'
    const clean = raw.replace(/```json|```/g, '').trim()
    const minutes = JSON.parse(clean)
    console.log('✅ Minutes generated')

    // ── Step 5: Saving ─────────────────────────────────────────────────────
    await setStatus('processing', '💾 Saving minutes to database...')

    await supabase.from('meetings').update({
      transcript,
      summary: minutes.summary,
      action_items: minutes.action_items,
      status: 'done',
      progress_message: '✅ All done!'
    }).eq('id', meetingId)

    // Save action items to separate table
    if (minutes.action_items?.length > 0) {
      const { data: meetingRow } = await supabase
        .from('meetings').select('user_id').eq('id', meetingId).single()

      const itemsToInsert = minutes.action_items
        .filter((item: any) => item.task && item.task !== 'null')
        .map((item: any) => ({
          meeting_id: meetingId,
          user_id: meetingRow?.user_id,
          task: item.task,
          assignee: item.assignee && item.assignee !== 'null' ? item.assignee : null,
          deadline: item.deadline && item.deadline !== 'null'
            ? (() => {
                try {
                  const d = new Date(item.deadline)
                  return isNaN(d.getTime()) ? null : d.toISOString()
                } catch { return null }
              })()
            : null,
        }))

      if (itemsToInsert.length > 0) {
        await supabase.from('action_items').insert(itemsToInsert)
      }
    }

    console.log(`✅ Meeting ${meetingId} processed successfully`)

    // Send email notification if configured
    if (process.env.RESEND_API_KEY) {
      try {
        const { sendMeetingReadyEmail } = await import('../lib/email')
        const { data: meetingRow } = await supabase
          .from('meetings').select('user_id, title, summary').eq('id', meetingId).single()
        if (meetingRow) {
          const { data: userData } = await supabase.auth.admin.getUserById(meetingRow.user_id)
          if (userData?.user?.email) {
            await sendMeetingReadyEmail(
              userData.user.email,
              meetingRow.title,
              meetingId,
              meetingRow.summary || '',
              minutes.action_items?.length || 0
            )
          }
        }
      } catch (emailErr: any) {
        console.warn('Email notification skipped:', emailErr.message)
      }
    }

  } catch (err: any) {
    console.error('❌ Processing error:', err.message)
    await supabase.from('meetings').update({
      status: 'failed',
      progress_message: '❌ Processing failed: ' + err.message
    }).eq('id', meetingId)
  }
})

export default router