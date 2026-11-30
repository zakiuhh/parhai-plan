import { createClient } from 'npm:@supabase/supabase-js@2'
import nodemailer from 'npm:nodemailer@^9'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function cleanText(value: unknown, maxLength: number) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength)
    : ''
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return jsonResponse({ error: 'Authentication required' }, 401)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Service unavailable' }, 503)
  }

  const authClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: { user }, error: authError } = await authClient.auth.getUser()
  if (authError || !user) return jsonResponse({ error: 'Authentication required' }, 401)

  const contentLength = Number(request.headers.get('Content-Length') ?? 0)
  if (contentLength > 8192) return jsonResponse({ error: 'Request is too large' }, 413)

  let rawPayload: unknown
  try {
    rawPayload = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid request body' }, 400)
  }
  if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
    return jsonResponse({ error: 'Invalid request body' }, 400)
  }
  const payload = rawPayload as Record<string, unknown>

  const universityName = cleanText(payload.universityName, 160)
  const campusName = cleanText(payload.campusName, 160)
  const city = cleanText(payload.city, 120)
  const details = cleanText(payload.details, 2000)

  if (universityName.length < 2 || campusName.length < 2 || city.length < 2) {
    return jsonResponse({ error: 'University, campus, and city are required' }, 400)
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: campusRequest, error: insertError } = await adminClient
    .from('campus_requests')
    .insert({
      requested_by: user.id,
      university_name: universityName,
      campus_name: campusName,
      city,
      details,
    })
    .select('id')
    .single()

  if (insertError || !campusRequest) {
    const status = insertError?.code === '23505' ? 409 : 400
    return jsonResponse({ error: status === 409 ? 'A matching request is already pending' : 'Could not save campus request' }, status)
  }

  const smtpHost = Deno.env.get('SMTP_HOSTNAME')
  const smtpUsername = Deno.env.get('SMTP_USERNAME')
  const smtpPassword = Deno.env.get('SMTP_PASSWORD')
  const fromEmail = Deno.env.get('SMTP_FROM')
  const notifyEmail = Deno.env.get('CAMPUS_REQUEST_NOTIFY_EMAIL')
  if (!smtpHost || !smtpUsername || !smtpPassword || !fromEmail || !notifyEmail) {
    return jsonResponse({ requestId: campusRequest.id, notificationSent: false })
  }

  const emailText = [
    'A student submitted a missing-campus request.',
    '',
    `Request ID: ${campusRequest.id}`,
    `University: ${universityName}`,
    `Campus: ${campusName}`,
    `City: ${city}`,
    `Student email: ${user.email ?? 'Not available'}`,
    `Details: ${details || 'None provided'}`,
  ].join('\n')

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: 465,
    secure: true,
    auth: { user: smtpUsername, pass: smtpPassword },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000,
  })

  try {
    await transporter.sendMail({
      from: fromEmail,
      to: notifyEmail,
      subject: `Campus directory request: ${campusName}`,
      text: emailText,
    })
    return jsonResponse({ requestId: campusRequest.id, notificationSent: true })
  } catch {
    console.error('Campus request SMTP notification delivery failed')
    return jsonResponse({ requestId: campusRequest.id, notificationSent: false })
  } finally {
    transporter.close()
  }
})
