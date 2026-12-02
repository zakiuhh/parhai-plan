import { createClient } from 'npm:@supabase/supabase-js@2'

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

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)

function randomInt(maxExclusive: number) {
  const range = 0x1_0000_0000
  const limit = range - (range % maxExclusive)
  const values = new Uint32Array(1)
  do {
    crypto.getRandomValues(values)
  } while (values[0] >= limit)
  return values[0] % maxExclusive
}

function generateTemporaryPassword() {
  const groups = [
    'ABCDEFGHJKLMNPQRSTUVWXYZ',
    'abcdefghijkmnopqrstuvwxyz',
    '23456789',
    '!@#$%*-_',
  ]
  const alphabet = groups.join('')
  const characters = groups.map((group) => group[randomInt(group.length)])
  while (characters.length < 24) characters.push(alphabet[randomInt(alphabet.length)])
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1)
    ;[characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]]
  }
  return characters.join('')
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
  if (contentLength > 16384) return jsonResponse({ error: 'Request is too large' }, 413)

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
  const action = cleanText(payload.action, 40)
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: adminRow, error: adminLookupError } = await adminClient
    .from('website_admins')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()
  if (adminLookupError) {
    console.error('Could not check website administrator access:', adminLookupError.message)
    return jsonResponse({ error: 'Could not verify administrator access' }, 500)
  }
  const isAdmin = Boolean(adminRow)

  async function preventRemovingLastAdmin(targetId: string) {
    const { data: targetAdmin, error: targetError } = await adminClient
      .from('website_admins')
      .select('user_id')
      .eq('user_id', targetId)
      .maybeSingle()
    if (targetError) throw targetError
    if (!targetAdmin) return false

    const { count, error } = await adminClient
      .from('website_admins')
      .select('user_id', { count: 'exact', head: true })
    if (error) throw error
    return (count ?? 0) <= 1
  }

  if (action === 'delete-own-account') {
    if (payload.confirmation !== 'DELETE') return jsonResponse({ error: 'Account deletion confirmation is required' }, 400)
    try {
      if (isAdmin && await preventRemovingLastAdmin(user.id)) {
        return jsonResponse({ error: 'Add another website administrator before deleting this account' }, 409)
      }
    } catch (error) {
      console.error('Could not verify the administrator count before account deletion:', error)
      return jsonResponse({ error: 'Could not verify account deletion permissions' }, 500)
    }
    const { error } = await adminClient.auth.admin.deleteUser(user.id)
    if (error) {
      console.error('Could not delete the authenticated account:', error.message)
      return jsonResponse({ error: 'Account deletion failed. Please contact support.' }, 500)
    }
    return jsonResponse({ deleted: true })
  }

  if (action === 'create-class-student') {
    const classId = cleanText(payload.classId, 64)
    const displayName = cleanText(payload.displayName, 100)
    const email = cleanText(payload.email, 254).toLowerCase()
    if (!isUuid(classId) || displayName.length < 2 || !isEmail(email)) {
      return jsonResponse({ error: 'Enter a valid class, student name, and email address' }, 400)
    }

    const { data: canManageClass, error: managerError } = await authClient
      .rpc('is_class_manager', { p_class_id: classId })
    if (managerError) {
      console.error('Could not verify class manager access:', managerError.message)
      return jsonResponse({ error: 'Could not verify class access' }, 500)
    }
    if (canManageClass !== true) return jsonResponse({ error: 'Class representative access is required' }, 403)

    const { data: classRow, error: classError } = await authClient
      .from('campus_classes')
      .select('id, campus_id')
      .eq('id', classId)
      .eq('is_active', true)
      .maybeSingle()
    if (classError) {
      console.error('Could not verify the active class:', classError.message)
      return jsonResponse({ error: 'Could not verify the selected class' }, 500)
    }
    if (!classRow) return jsonResponse({ error: 'The selected class is unavailable' }, 404)

    const { data: campus, error: campusError } = await adminClient
      .from('campuses')
      .select('id')
      .eq('id', classRow.campus_id)
      .eq('is_active', true)
      .maybeSingle()
    if (campusError) {
      console.error('Could not verify the class campus:', campusError.message)
      return jsonResponse({ error: 'Could not verify the class campus' }, 500)
    }
    if (!campus) return jsonResponse({ error: 'The class campus is unavailable' }, 409)

    const temporaryPassword = generateTemporaryPassword()
    const { data: createdUser, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: { display_name: displayName },
    })
    if (createError || !createdUser.user) {
      if (createError?.message.toLowerCase().includes('already')) {
        return jsonResponse({ error: 'An account already exists for this email. Use the existing-account option instead.' }, 409)
      }
      console.error('Could not create a class student account:', createError?.message ?? 'No user returned')
      return jsonResponse({ error: 'Could not create the student account' }, 500)
    }

    const studentId = createdUser.user.id
    const { data: studentProfile, error: profileError } = await adminClient.from('profiles').update({
      campus_id: classRow.campus_id,
      onboarding_completed_at: null,
    }).eq('id', studentId).select('id').maybeSingle()
    if (profileError || !studentProfile) {
      console.error('Could not set the new student campus:', profileError?.message ?? 'Student profile was not found')
      const { error: rollbackError } = await adminClient.auth.admin.deleteUser(studentId)
      if (rollbackError) console.error('Could not roll back an incomplete student account:', rollbackError.message)
      return jsonResponse({ error: 'Could not finish setting up the student account' }, 500)
    }

    const { error: membershipError } = await adminClient.from('campus_class_memberships').insert({
      class_id: classId,
      user_id: studentId,
      role: 'student',
      status: 'active',
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    if (membershipError) {
      console.error('Could not add the new student to the class:', membershipError.message)
      const { error: rollbackError } = await adminClient.auth.admin.deleteUser(studentId)
      if (rollbackError) console.error('Could not roll back an incomplete student account:', rollbackError.message)
      return jsonResponse({ error: 'Could not add the new account to this class' }, 500)
    }

    return jsonResponse({ email, temporaryPassword })
  }

  if (!isAdmin) return jsonResponse({ error: 'Website administrator access is required' }, 403)

  if (action === 'list-users') {
    const pageValue = Number.parseInt(String(payload.page ?? '1'), 10)
    const page = Number.isFinite(pageValue) ? Math.max(1, Math.min(pageValue, 10000)) : 1
    const perPage = 50
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage })
    if (error) {
      console.error('Could not list website users:', error.message)
      return jsonResponse({ error: 'Could not load website users' }, 500)
    }
    const userRows = data.users ?? []
    const userIds = userRows.map((row) => row.id)
    const { data: profiles, error: profileError } = userIds.length
      ? await adminClient.from('profiles')
        .select('id, display_name, personal_email, student_email, created_at')
        .in('id', userIds)
      : { data: [], error: null }
    if (profileError) {
      console.error('Could not load website user profiles:', profileError.message)
      return jsonResponse({ error: 'Could not load website user profiles' }, 500)
    }
    const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]))
    const { data: websiteAdmins, error: adminsError } = await adminClient
      .from('website_admins')
      .select('user_id')
    if (adminsError) {
      console.error('Could not load website administrator labels:', adminsError.message)
      return jsonResponse({ error: 'Could not load website administrator labels' }, 500)
    }
    const adminIds = new Set((websiteAdmins ?? []).map((row) => row.user_id))
    const { data: campusAdminRows, error: campusAdminError } = await adminClient
      .from('campus_admins')
      .select('user_id, campus_id')
    if (campusAdminError) {
      console.error('Could not load campus administrator assignments:', campusAdminError.message)
      return jsonResponse({ error: 'Could not load campus administrator assignments' }, 500)
    }
    const { data: campuses, error: campusesError } = await adminClient
      .from('campuses')
      .select('id, name, city, university_id, is_active')
      .order('name')
    if (campusesError) {
      console.error('Could not load campuses for role management:', campusesError.message)
      return jsonResponse({ error: 'Could not load campuses for role management' }, 500)
    }
    const universityIds = [...new Set((campuses ?? []).map((campus) => campus.university_id))]
    const { data: universities, error: universitiesError } = universityIds.length
      ? await adminClient.from('universities').select('id, name').in('id', universityIds)
      : { data: [], error: null }
    if (universitiesError) {
      console.error('Could not load university names for role management:', universitiesError.message)
      return jsonResponse({ error: 'Could not load campus role labels' }, 500)
    }
    const universityNames = new Map((universities ?? []).map((row) => [row.id, row.name]))
    const campusAdminIdsByUser = new Map<string, string[]>()
    for (const row of campusAdminRows ?? []) {
      const assignments = campusAdminIdsByUser.get(row.user_id) ?? []
      assignments.push(row.campus_id)
      campusAdminIdsByUser.set(row.user_id, assignments)
    }
    return jsonResponse({
      page,
      perPage,
      hasMore: userRows.length === perPage,
      campuses: (campuses ?? []).map((campus) => ({
        ...campus,
        university_name: universityNames.get(campus.university_id) ?? '',
      })),
      users: userRows.map((row) => ({
        id: row.id,
        email: row.email ?? '',
        created_at: row.created_at,
        banned_until: row.banned_until ?? null,
        is_website_admin: adminIds.has(row.id),
        campus_admin_campuses: campusAdminIdsByUser.get(row.id) ?? [],
        ...(profileById.get(row.id) ?? {}),
      })),
    })
  }

  const targetId = cleanText(payload.userId, 64)
  if (!isUuid(targetId)) return jsonResponse({ error: 'A valid user ID is required' }, 400)

  if (action === 'set-campus-admin') {
    const campusId = cleanText(payload.campusId, 64)
    if (!isUuid(campusId) || typeof payload.enabled !== 'boolean') {
      return jsonResponse({ error: 'A valid campus and role state are required' }, 400)
    }
    const [{ data: targetUser, error: targetUserError }, { data: campus, error: campusError }] = await Promise.all([
      adminClient.auth.admin.getUserById(targetId),
      adminClient.from('campuses').select('id').eq('id', campusId).maybeSingle(),
    ])
    if (targetUserError) {
      console.error('Could not verify campus administrator target user:', targetUserError.message)
      return jsonResponse({ error: 'Could not verify the selected user' }, 500)
    }
    if (!targetUser.user) return jsonResponse({ error: 'The selected user could not be found' }, 404)
    if (campusError) {
      console.error('Could not verify campus administrator target campus:', campusError.message)
      return jsonResponse({ error: 'Could not verify the selected campus' }, 500)
    }
    if (!campus) return jsonResponse({ error: 'The selected campus could not be found' }, 404)

    const assignment = adminClient.from('campus_admins')
    const result = payload.enabled
      ? await assignment.upsert({ campus_id: campusId, user_id: targetId, assigned_by: user.id }, { onConflict: 'campus_id,user_id', ignoreDuplicates: true })
      : await assignment.delete().eq('campus_id', campusId).eq('user_id', targetId)
    if (result.error) {
      console.error('Could not update campus administrator access:', result.error.message)
      return jsonResponse({ error: 'Could not update campus administrator access' }, 500)
    }
    return jsonResponse({ updated: true })
  }

  if (action === 'update-user-profile') {
    const displayName = cleanText(payload.displayName, 100)
    const personalEmail = cleanText(payload.personalEmail, 254).toLowerCase()
    const studentEmail = cleanText(payload.studentEmail, 254).toLowerCase()
    if (displayName.length < 2 || !isEmail(personalEmail) || (studentEmail && !isEmail(studentEmail))) {
      return jsonResponse({ error: 'Enter a name and valid email addresses' }, 400)
    }
    const { error } = await adminClient.from('profiles').update({
      display_name: displayName,
      personal_email: personalEmail,
      student_email: studentEmail || null,
    }).eq('id', targetId)
    if (error) {
      console.error('Could not update a website user profile:', error.message)
      return jsonResponse({ error: 'Could not update this user profile' }, 500)
    }
    return jsonResponse({ updated: true })
  }

  if (action === 'delete-user') {
    if (payload.confirmation !== 'DELETE') return jsonResponse({ error: 'User deletion confirmation is required' }, 400)
    if (targetId === user.id) return jsonResponse({ error: 'Use profile settings to delete your own account' }, 400)
    try {
      if (await preventRemovingLastAdmin(targetId)) {
        return jsonResponse({ error: 'Add another website administrator before deleting this account' }, 409)
      }
    } catch (error) {
      console.error('Could not verify administrator count before deleting a user:', error)
      return jsonResponse({ error: 'Could not verify user deletion permissions' }, 500)
    }
    const { error } = await adminClient.auth.admin.deleteUser(targetId)
    if (error) {
      console.error('Could not delete a website user:', error.message)
      return jsonResponse({ error: 'Could not delete this user' }, 500)
    }
    return jsonResponse({ deleted: true })
  }

  return jsonResponse({ error: 'Unknown user-management action' }, 400)
})
