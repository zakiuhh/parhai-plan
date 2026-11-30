import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { t } from '../i18n'
import { supabase } from '../lib/supabase'
import './account.css'

async function invokeManagement(body) {
  const { data, error } = await supabase.functions.invoke('manage-users', { body })
  if (error) {
    const response = error.context
    if (response && typeof response.clone === 'function') {
      const responseData = await response.clone().json().catch(() => null)
      if (responseData?.error) throw new Error(responseData.error)
    }
    throw error
  }
  if (data?.error) throw new Error(data.error)
  return data
}

export function AdminUsersPage({ language }) {
  const { user } = useAuth()
  const [users, setUsers] = useState([])
  const [campuses, setCampuses] = useState([])
  const [selectedCampusId, setSelectedCampusId] = useState('')
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deletePhrase, setDeletePhrase] = useState('')

  const loadUsers = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setErrorMessage('')
    try {
      const data = await invokeManagement({ action: 'list-users', page })
      setUsers(data.users ?? [])
      setCampuses(data.campuses ?? [])
      setSelectedCampusId((current) => current || data.campuses?.[0]?.id || '')
      setHasMore(Boolean(data.hasMore))
    } catch (error) {
      console.error('Could not load website users:', error)
      setErrorMessage(error instanceof Error ? error.message : t('adminUsers.loadError', language))
    } finally {
      setLoading(false)
    }
  }, [language, page, user])

  useEffect(() => { loadUsers() }, [loadUsers])

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    if (!query) return users
    return users.filter((row) => [row.display_name, row.email, row.personal_email, row.student_email]
      .some((value) => value?.toLocaleLowerCase().includes(query)))
  }, [search, users])

  if (!user) return <Navigate to="/login" replace />

  const updateUserField = (userId, field, value) => {
    setUsers((current) => current.map((row) => row.id === userId ? { ...row, [field]: value } : row))
  }

  const saveUser = async (event, row) => {
    event.preventDefault()
    setSavingId(row.id)
    setErrorMessage('')
    setNotice('')
    try {
      await invokeManagement({
        action: 'update-user-profile',
        userId: row.id,
        displayName: row.display_name,
        personalEmail: row.personal_email,
        studentEmail: row.student_email,
      })
      setNotice(t('adminUsers.saved', language))
    } catch (error) {
      console.error('Could not update a website user:', error)
      setErrorMessage(error instanceof Error ? error.message : t('adminUsers.saveError', language))
    } finally {
      setSavingId('')
    }
  }

  const toggleCampusAdmin = async (row) => {
    if (!selectedCampusId) return
    const currentAssignments = row.campus_admin_campuses ?? []
    const enabled = !currentAssignments.includes(selectedCampusId)
    setSavingId(row.id)
    setErrorMessage('')
    setNotice('')
    try {
      await invokeManagement({
        action: 'set-campus-admin',
        userId: row.id,
        campusId: selectedCampusId,
        enabled,
      })
      setUsers((current) => current.map((item) => {
        if (item.id !== row.id) return item
        const assignments = item.campus_admin_campuses ?? []
        return {
          ...item,
          campus_admin_campuses: enabled
            ? [...new Set([...assignments, selectedCampusId])]
            : assignments.filter((id) => id !== selectedCampusId),
        }
      }))
      setNotice(t(enabled ? 'adminUsers.campusAdminGranted' : 'adminUsers.campusAdminRemoved', language))
    } catch (error) {
      console.error('Could not update campus administrator access:', error)
      setErrorMessage(error instanceof Error ? error.message : t('adminUsers.saveError', language))
    } finally {
      setSavingId('')
    }
  }

  const deleteUser = async () => {
    if (!deleteTarget) return
    setSavingId(deleteTarget.id)
    setErrorMessage('')
    try {
      await invokeManagement({ action: 'delete-user', userId: deleteTarget.id, confirmation: 'DELETE' })
      setDeleteTarget(null)
      setDeletePhrase('')
      setNotice(t('adminUsers.deleted', language))
      await loadUsers()
    } catch (error) {
      console.error('Could not delete a website user:', error)
      setDeleteTarget(null)
      setDeletePhrase('')
      setErrorMessage(error instanceof Error ? error.message : t('adminUsers.deleteError', language))
    } finally {
      setSavingId('')
    }
  }

  return (
    <section className="account-page admin-users-page" aria-labelledby="admin-users-title">
      <div className="account-page__intro">
        <p className="eyebrow">{t('adminUsers.eyebrow', language)}</p>
        <h1 id="admin-users-title">{t('adminUsers.title', language)}</h1>
        <p>{t('adminUsers.description', language)}</p>
      </div>
      <div className="admin-users-toolbar">
        <label className="campus-field">
          <span>{t('adminUsers.searchLabel', language)}</span>
          <input onChange={(event) => setSearch(event.target.value)} type="search" value={search} />
        </label>
        <span>{t('adminUsers.pageLabel', language).replace('{page}', String(page))}</span>
      </div>
      {errorMessage ? <p className="campus-message campus-message--error" role="alert">{errorMessage}</p> : null}
      {notice ? <p className="campus-message campus-message--success" role="status">{notice}</p> : null}

      {loading ? <p role="status">{t('adminUsers.loading', language)}</p> : filteredUsers.length ? (
        <ul className="admin-user-list">
          {filteredUsers.map((row) => (
            <li className="account-card admin-user-card" key={row.id}>
              <details>
                <summary>
                  <span><strong>{row.display_name || t('adminUsers.unnamed', language)}</strong><small>{row.email}</small></span>
                  <span className="admin-user-badges">
                    {row.is_website_admin ? <span className="admin-user-badge">{t('adminUsers.adminBadge', language)}</span> : null}
                    {row.campus_admin_campuses?.length ? <span className="admin-user-badge">{t('adminUsers.campusAdminBadge', language).replace('{count}', String(row.campus_admin_campuses.length))}</span> : null}
                  </span>
                </summary>
                <form className="account-form admin-user-form" onSubmit={(event) => saveUser(event, row)}>
                  <label className="campus-field"><span>{t('profile.nameLabel', language)}</span>
                    <input maxLength={100} minLength={2} onChange={(event) => updateUserField(row.id, 'display_name', event.target.value)} required value={row.display_name ?? ''} />
                  </label>
                  <label className="campus-field"><span>{t('profile.personalEmailLabel', language)}</span>
                    <input maxLength={254} onChange={(event) => updateUserField(row.id, 'personal_email', event.target.value)} required type="email" value={row.personal_email ?? ''} />
                  </label>
                  <label className="campus-field"><span>{t('profile.studentEmailLabel', language)}</span>
                    <input maxLength={254} onChange={(event) => updateUserField(row.id, 'student_email', event.target.value)} type="email" value={row.student_email ?? ''} />
                  </label>
                  <label className="campus-field">
                    <span>{t('adminUsers.campusAccessLabel', language)}</span>
                    <select onChange={(event) => setSelectedCampusId(event.target.value)} value={selectedCampusId}>
                      <option value="">{t('adminUsers.chooseCampus', language)}</option>
                      {campuses.map((campus) => (
                        <option key={campus.id} value={campus.id}>
                          {campus.name} · {campus.city}{campus.university_name ? ` · ${campus.university_name}` : ''}{campus.is_active ? '' : ` · ${t('adminUsers.inactiveCampus', language)}`}
                        </option>
                      ))}
                    </select>
                  </label>
                  {selectedCampusId ? (
                    <Button
                      disabled={savingId === row.id}
                      onClick={() => toggleCampusAdmin(row)}
                      type="button"
                      variant="outline"
                    >
                      {(row.campus_admin_campuses ?? []).includes(selectedCampusId)
                        ? t('adminUsers.removeCampusAdmin', language)
                        : t('adminUsers.grantCampusAdmin', language)}
                    </Button>
                  ) : null}
                  <p className="admin-user-meta">{t('adminUsers.joinedLabel', language)} {row.created_at ? new Date(row.created_at).toLocaleDateString() : '—'}</p>
                  <div className="admin-user-actions">
                    <Button disabled={savingId === row.id} type="submit">{savingId === row.id ? t('profile.saving', language) : t('profile.save', language)}</Button>
                    <Button disabled={savingId === row.id || row.id === user.id} onClick={() => { setDeleteTarget(row); setDeletePhrase('') }} type="button" variant="outline">
                      {t('adminUsers.deleteUser', language)}
                    </Button>
                  </div>
                </form>
              </details>
            </li>
          ))}
        </ul>
      ) : <p className="campus-empty">{t(search ? 'adminUsers.noSearchResults' : 'adminUsers.empty', language)}</p>}

      <div className="admin-users-pagination">
        <Button disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} type="button" variant="outline">{t('adminUsers.previous', language)}</Button>
        <Button disabled={!hasMore || loading} onClick={() => setPage((current) => current + 1)} type="button" variant="outline">{t('adminUsers.next', language)}</Button>
      </div>

      <ConfirmDialog
        cancelLabel={t('profile.cancel', language)}
        closeOnConfirm={false}
        confirmDisabled={savingId === deleteTarget?.id || deletePhrase !== t('profile.deletePhrase', language)}
        confirmLabel={savingId === deleteTarget?.id ? t('profile.deleting', language) : t('adminUsers.confirmDelete', language)}
        message={deleteTarget ? t('adminUsers.deleteConfirmMessage', language).replace('{email}', deleteTarget.email) : ''}
        onCancel={() => { setDeleteTarget(null); setDeletePhrase('') }}
        onConfirm={deleteUser}
        open={Boolean(deleteTarget)}
        title={t('adminUsers.deleteConfirmTitle', language)}
      >
        <label className="campus-field account-delete-confirmation">
          <span>{t('profile.typeDeleteLabel', language)}</span>
          <input autoComplete="off" onChange={(event) => setDeletePhrase(event.target.value)} value={deletePhrase} />
        </label>
      </ConfirmDialog>
    </section>
  )
}
