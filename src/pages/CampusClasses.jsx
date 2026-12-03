import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { t } from '../i18n'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

function messageForError(error, language) {
  if (error?.message === 'INVITE_REJECTED') return t('campus.classes.inviteInvalid', language)
  console.error('Campus class action failed:', error)
  const missingStageThreeSchema = ['42P01', 'PGRST202', 'PGRST204', 'PGRST205'].includes(error?.code)
    || /relation .* does not exist|could not find .* (table|function).*schema cache/i.test(error?.message ?? '')
  return t(missingStageThreeSchema ? 'campus.classes.migrationRequired' : 'campus.classes.actionError', language)
}

export function CampusClasses({ campusId, language, compact = false }) {
  const { user } = useAuth()
  const [classes, setClasses] = useState([])
  const [myMemberships, setMyMemberships] = useState([])
  const [managerRosters, setManagerRosters] = useState({})
  const [isCampusAdmin, setIsCampusAdmin] = useState(false)
  const [isWebsiteAdmin, setIsWebsiteAdmin] = useState(false)
  const [className, setClassName] = useState('')
  const [section, setSection] = useState('')
  const [description, setDescription] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [createdInvites, setCreatedInvites] = useState({})
  const [classToDelete, setClassToDelete] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [loadError, setLoadError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const loadClasses = useCallback(async () => {
    if (!supabase || !campusId || !user) return
    setLoading(true)
    setLoadError('')

    try {
      const [membershipResult, adminResult, websiteAdminResult] = await Promise.all([
        supabase
          .from('campus_class_memberships')
          .select('id, class_id, user_id, role, status, requested_at')
          .eq('user_id', user.id),
        supabase.rpc('is_campus_admin', { p_campus_id: campusId }),
        supabase.rpc('is_website_admin'),
      ])
      const failedResult = [membershipResult, adminResult, websiteAdminResult].find((result) => result.error)
      if (failedResult) throw failedResult.error

      const membershipRows = membershipResult.data ?? []
      const isAdmin = adminResult.data === true
      const visibleClassIds = membershipRows
        .filter((membership) => membership.status === 'active')
        .map((membership) => membership.class_id)
      const classQuery = supabase
        .from('campus_classes')
        .select('id, campus_id, name, section, description')
        .eq('campus_id', campusId)
        .eq('is_active', true)
      let classRows = []
      if (isAdmin) {
        const { data, error } = await classQuery.order('name')
        if (error) throw error
        classRows = data ?? []
      } else if (visibleClassIds.length) {
        const { data, error } = await classQuery.in('id', visibleClassIds).order('name')
        if (error) throw error
        classRows = data ?? []
      }
      const myMembershipByClass = new Map(membershipRows.map((membership) => [membership.class_id, membership]))
      const managerClassIds = classRows
        .filter((classRow) => isAdmin || (
          myMembershipByClass.get(classRow.id)?.role === 'cr'
          && myMembershipByClass.get(classRow.id)?.status === 'active'
        ))
        .map((classRow) => classRow.id)
      const rosterResults = await Promise.all(managerClassIds.map(async (classId) => {
        const result = await supabase.rpc('get_class_members_for_manager', { p_class_id: classId })
        if (result.error) throw result.error
        return [classId, result.data ?? []]
      }))

      setClasses(classRows)
      setMyMemberships(membershipRows)
      setIsCampusAdmin(isAdmin)
      setIsWebsiteAdmin(websiteAdminResult.data === true)
      setManagerRosters(Object.fromEntries(rosterResults))
    } catch (error) {
      setLoadError(messageForError(error, language))
      setClasses([])
      setMyMemberships([])
      setManagerRosters({})
    } finally {
      setLoading(false)
    }
  }, [campusId, language, user])

  useEffect(() => {
    loadClasses()
  }, [loadClasses])

  const membershipByClass = useMemo(() => (
    new Map(myMemberships.map((membership) => [membership.class_id, membership]))
  ), [myMemberships])

  const runAction = async (action, successKey) => {
    setSaving(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await action()
      if (successKey) setSuccessMessage(t(successKey, language))
      await loadClasses()
    } catch (error) {
      setErrorMessage(messageForError(error, language))
    } finally {
      setSaving(false)
    }
  }

  const createClass = (event) => {
    event.preventDefault()
    runAction(async () => {
      const { error } = await supabase.rpc('create_campus_class', {
        p_campus_id: campusId,
        p_name: className,
        p_section: section,
        p_description: description,
      })
      if (error) throw error
      setClassName('')
      setSection('')
      setDescription('')
    }, 'campus.classes.classCreated')
  }


  const deleteClass = (classRow) => runAction(async () => {
    const { data: resources, error: resourceError } = await supabase
      .from('class_resources')
      .select('storage_path')
      .eq('class_id', classRow.id)
    if (resourceError) throw resourceError

    const storagePaths = (resources ?? []).map((resource) => resource.storage_path).filter(Boolean)
    if (storagePaths.length) {
      const { error: storageError } = await supabase.storage.from('class-documents').remove(storagePaths)
      if (storageError) throw storageError
    }

    const { error } = await supabase.rpc('delete_campus_class', { p_class_id: classRow.id })
    if (error) throw error
    setClassToDelete(null)
  }, 'campus.classes.classDeleted')

  const acceptInvite = (event) => {
    event.preventDefault()
    runAction(async () => {
      const { data, error } = await supabase.rpc('join_class_with_invite', { p_invite_code: inviteCode.trim() })
      if (error) throw error
      if (!data) throw new Error('INVITE_REJECTED')
      setInviteCode('')
    }, 'campus.classes.inviteJoined')
  }

  const makeInvite = (classId, role) => runAction(async () => {
    const { data, error } = await supabase.rpc('create_class_invite', {
      p_class_id: classId,
      p_max_uses: 25,
      p_expires_in_hours: 168,
      p_role: role,
    })
    if (error) throw error
    setCreatedInvites((current) => ({ ...current, [`${classId}:${role}`]: data }))
  }, 'campus.classes.inviteCreated')

  const reviewRequest = (membershipId, approve) => runAction(async () => {
    const { error } = await supabase.rpc('review_class_join_request', {
      p_membership_id: membershipId,
      p_approve: approve,
    })
    if (error) throw error
  }, approve ? 'campus.classes.memberApproved' : 'campus.classes.memberRejected')

  const changeRole = (membershipId, role) => runAction(async () => {
    const { error } = await supabase.rpc('set_class_member_role', {
      p_membership_id: membershipId,
      p_role: role,
    })
    if (error) throw error
  }, 'campus.classes.roleUpdated')

  const copyInvite = async (code) => {
    try {
      await navigator.clipboard.writeText(code)
      setSuccessMessage(t('campus.classes.inviteCopied', language))
    } catch {
      setErrorMessage(t('campus.classes.copyError', language))
    }
  }

  if (!campusId) return null

  return (
    <section className="card campus-card campus-classes" aria-labelledby="campus-classes-title">
      <div className="campus-card__heading">
        <div>
          {!compact ? <p className="eyebrow">{t('campus.classes.eyebrow', language)}</p> : null}
          <h2 id="campus-classes-title">{t(compact ? 'campus.classes.yourClasses' : 'campus.classes.title', language)}</h2>
        </div>
        {!compact ? <p>{t('campus.classes.description', language)}</p> : null}
      </div>

      {loadError || errorMessage ? (
        <p className="campus-message campus-message--error" role="alert">{loadError || errorMessage}</p>
      ) : null}
      {successMessage ? <p className="campus-message campus-message--success" role="status">{successMessage}</p> : null}

      {!loadError ? (
        <details className="campus-class-invite-disclosure" open={!classes.length && !isCampusAdmin}>
          <summary>{t('campus.classes.inviteCodeToggle', language)}</summary>
          <form className="campus-class-invite-form" onSubmit={acceptInvite}>
            <label className="campus-field">
              <span>{t('campus.classes.inviteCodeLabel', language)}</span>
              <input
                autoCapitalize="characters"
                autoComplete="off"
                maxLength={36}
                onChange={(event) => setInviteCode(event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 36))}
                placeholder={t('campus.classes.inviteCodePlaceholder', language)}
                spellCheck={false}
                value={inviteCode}
              />
              <span className="campus-field__hint">{t('campus.classes.inviteCodeDescription', language)}</span>
            </label>
            <Button disabled={saving || !inviteCode.trim()} type="submit">
              {saving ? t('campus.classes.joining', language) : t('campus.classes.joinWithInvite', language)}
            </Button>
          </form>
        </details>
      ) : null}

      {isWebsiteAdmin ? (
        <details className="campus-class-admin-disclosure">
          <summary>{t('campus.classes.createTitle', language)}</summary>
          <form className="campus-class-create-form" onSubmit={createClass}>
            <label className="campus-field">
              <span>{t('campus.classes.classNameLabel', language)}</span>
              <input maxLength={120} minLength={2} onChange={(event) => setClassName(event.target.value)} required value={className} />
            </label>
            <label className="campus-field">
              <span>{t('campus.classes.sectionLabel', language)}</span>
              <input maxLength={80} onChange={(event) => setSection(event.target.value)} value={section} />
            </label>
            <label className="campus-field campus-field--wide">
              <span>{t('campus.classes.descriptionLabel', language)}</span>
              <textarea maxLength={2000} onChange={(event) => setDescription(event.target.value)} rows={3} value={description} />
            </label>
            <Button disabled={saving} type="submit">{t('campus.classes.createAction', language)}</Button>
          </form>
        </details>
      ) : null}

      {loading ? <p role="status">{t('campus.classes.loading', language)}</p> : loadError ? null : classes.length ? (
        <ul className="campus-class-list">
          {classes.map((classRow) => {
            const membership = membershipByClass.get(classRow.id)
            const roster = managerRosters[classRow.id] ?? []
            const isActiveCr = membership?.role === 'cr' && membership?.status === 'active'
            const isClassManager = isWebsiteAdmin || isActiveCr
            const canManageClass = isCampusAdmin || isClassManager
            const pending = roster.filter((member) => member.status === 'pending')
            const active = roster.filter((member) => member.status === 'active')
            const membershipLabel = membership?.status === 'active'
              ? t(`campus.classes.roles.${membership.role}`, language)
              : membership?.status === 'pending'
                ? t('campus.classes.pending', language)
                : membership?.status === 'rejected'
                  ? t('campus.classes.rejected', language)
                  : ''

            return (
              <li className="campus-class-item" key={classRow.id}>
                <div className="campus-class-item__main">
                  <div>
                    <h3>{classRow.name}{classRow.section ? <span> · {classRow.section}</span> : null}</h3>
                    {classRow.description ? <p>{classRow.description}</p> : null}
                  </div>
                  {membershipLabel ? <span className={`campus-class-status campus-class-status--${membership?.status}`}>{membershipLabel}</span> : null}
                </div>

                {membership?.status === 'active' || isWebsiteAdmin ? (
                  <Link className="campus-open-class" to={`/campus/classes/${classRow.id}`}>
                    {t('campus.classes.openClass', language)}
                  </Link>
                ) : null}
                {canManageClass ? (
                  <details className="campus-class-manager">
                    <summary>
                      {t('campus.classes.manageClass', language)}
                      {pending.length ? <span className="campus-class-manager__count">{pending.length}</span> : null}
                    </summary>
                    <div className="campus-class-manager__body">
                      <div className="campus-class-manager__heading">
                        <h4>{t('campus.classes.manageTitle', language)}</h4>
                        <div className="campus-class-manager__actions">
                          {isClassManager ? (
                            <Button disabled={saving} onClick={() => makeInvite(classRow.id, 'student')} type="button" variant="outline">
                              {t('campus.classes.createInvite', language)}
                            </Button>
                          ) : null}
                          {isCampusAdmin ? (
                            <Button disabled={saving} onClick={() => makeInvite(classRow.id, 'cr')} type="button" variant="outline">
                              {t('campus.classes.createCrInvite', language)}
                            </Button>
                          ) : null}
                          {isWebsiteAdmin ? (
                            <Button disabled={saving} onClick={() => setClassToDelete(classRow)} type="button" variant="outline">
                              {t('campus.classes.deleteClass', language)}
                            </Button>
                          ) : null}
                        </div>
                      </div>
                      {['student', 'cr'].map((role) => {
                        const code = createdInvites[`${classRow.id}:${role}`]
                        if (!code || (role === 'cr' && !isCampusAdmin) || (role === 'student' && !isClassManager)) return null
                        return (
                          <div className="campus-class-invite-code" key={role}>
                            <span>{t(`campus.classes.roles.${role}`, language)}</span>
                            <code>{code}</code>
                            <Button onClick={() => copyInvite(code)} type="button" variant="outline">
                              {t('campus.classes.copyInvite', language)}
                            </Button>
                          </div>
                        )
                      })}
                      {isClassManager && pending.length ? (
                        <div className="campus-class-roster">
                          <h5>{t('campus.classes.pendingRequests', language)}</h5>
                          {pending.map((member) => (
                            <div className="campus-class-member" key={member.membership_id}>
                              <span>{member.display_name}</span>
                              <div>
                                <Button disabled={saving} onClick={() => reviewRequest(member.membership_id, true)} type="button">
                                  {t('campus.classes.approve', language)}
                                </Button>
                                <Button disabled={saving} onClick={() => reviewRequest(member.membership_id, false)} type="button" variant="outline">
                                  {t('campus.classes.reject', language)}
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {isCampusAdmin && active.length ? (
                        <div className="campus-class-roster">
                          <h5>{t(isWebsiteAdmin ? 'campus.classes.activeMembers' : 'campus.classes.activeCrs', language)}</h5>
                          {active.map((member) => (
                            <div className="campus-class-member" key={member.membership_id}>
                              <span>{member.display_name} · {t(`campus.classes.roles.${member.role}`, language)}</span>
                              <Button
                                disabled={saving}
                                onClick={() => changeRole(member.membership_id, member.role === 'cr' ? 'student' : 'cr')}
                                type="button"
                                variant="outline"
                              >
                                {t(member.role === 'cr' ? 'campus.classes.removeCr' : 'campus.classes.makeCr', language)}
                              </Button>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </details>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : <p className="campus-empty">{t(isWebsiteAdmin ? 'campus.classes.adminEmpty' : isCampusAdmin ? 'campus.classes.empty' : 'campus.classes.noJoinedClasses', language)}</p>}
      <ConfirmDialog
        open={Boolean(classToDelete)}
        title={t('campus.classes.deleteClassTitle', language)}
        message={t('campus.classes.deleteClassWarning', language)}
        confirmLabel={t('campus.classes.deleteClass', language)}
        cancelLabel={t('dialog.cancel', language)}
        confirmDisabled={saving}
        closeOnConfirm={false}
        onConfirm={() => classToDelete && deleteClass(classToDelete)}
        onCancel={() => setClassToDelete(null)}
      />
    </section>
  )
}
