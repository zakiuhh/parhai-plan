import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/Button'
import { t } from '../i18n'
import { supabase } from '../lib/supabase'
import './campus.css'

function getErrorDetail(error) {
  const code = typeof error?.code === 'string' ? `${error.code}: ` : ''
  const message = typeof error?.message === 'string' ? error.message : 'Unknown review error'
  return `${code}${message}`.slice(0, 320)
}

function makeDraft(request) {
  return {
    universityName: request.approved_university_name || request.university_name || '',
    campusName: request.approved_campus_name || request.campus_name || '',
    city: request.approved_city || request.city || '',
    notes: request.review_notes || '',
  }
}

export function CampusReviewPage({ language }) {
  const [requests, setRequests] = useState([])
  const [drafts, setDrafts] = useState({})
  const [authorized, setAuthorized] = useState(null)
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [errorDetail, setErrorDetail] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const loadRequests = useCallback(async () => {
    if (!supabase) return
    setLoading(true)
    setErrorMessage('')
    setErrorDetail('')
    try {
      const { data: isReviewer, error: accessError } = await supabase.rpc('is_campus_reviewer')
      if (accessError) throw accessError
      setAuthorized(isReviewer === true)
      if (isReviewer !== true) {
        setRequests([])
        return
      }

      const { data, error } = await supabase.rpc('get_campus_requests_for_review')
      if (error) throw error
      const rows = data ?? []
      setRequests(rows)
      setDrafts(Object.fromEntries(rows.map((request) => [request.id, makeDraft(request)])))
    } catch (error) {
      console.error('Could not load campus review queue:', error)
      setAuthorized(false)
      setErrorMessage(t('campus.reviewError', language))
      setErrorDetail(getErrorDetail(error))
    } finally {
      setLoading(false)
    }
  }, [language])

  useEffect(() => {
    loadRequests()
  }, [loadRequests])

  const updateDraft = (requestId, field, value) => {
    setDrafts((current) => ({
      ...current,
      [requestId]: { ...current[requestId], [field]: value },
    }))
  }

  const reviewRequest = async (event, request, action) => {
    event.preventDefault()
    const draft = drafts[request.id]
    if (!draft) return
    setSavingId(request.id)
    setErrorMessage('')
    setErrorDetail('')
    setSuccessMessage('')

    try {
      const { error } = await supabase.rpc('review_campus_request', {
        p_request_id: request.id,
        p_action: action,
        p_university_name: draft.universityName,
        p_campus_name: draft.campusName,
        p_city: draft.city,
        p_review_notes: draft.notes,
      })
      if (error) throw error
      setSuccessMessage(t(action === 'approve' ? 'campus.approveSuccess' : 'campus.rejectSuccess', language))
      await loadRequests()
    } catch (error) {
      console.error('Could not review campus request:', error)
      setErrorMessage(t('campus.reviewError', language))
      setErrorDetail(getErrorDetail(error))
    } finally {
      setSavingId('')
    }
  }

  return (
    <main className="page-content campus-page campus-review-page">
      <header className="campus-page__intro">
        <p className="eyebrow">{t('campus.reviewEyebrow', language)}</p>
        <h1>{t('campus.reviewTitle', language)}</h1>
        <p>{t('campus.reviewDescription', language)}</p>
        <Link className="campus-review-back" to="/campus">{t('campus.backToCampus', language)}</Link>
      </header>

      {errorMessage ? (
        <div className="campus-message campus-message--error" role="alert">
          <p>{errorMessage}</p>
          {errorDetail ? (
            <details className="campus-error-detail">
              <summary>{t('campus.technicalDetails', language)}</summary>
              <code>{errorDetail}</code>
            </details>
          ) : null}
        </div>
      ) : null}
      {successMessage ? <p className="campus-message campus-message--success" role="status">{successMessage}</p> : null}

      {loading ? <p role="status">{t('campus.loadingRequests', language)}</p> : null}
      {!loading && authorized === false && !errorMessage ? (
        <section className="card campus-review-notice">
          <h2>{t('campus.reviewerOnlyTitle', language)}</h2>
          <p>{t('campus.reviewerOnlyDescription', language)}</p>
        </section>
      ) : null}
      {!loading && authorized && !requests.length ? (
        <p className="campus-empty">{t('campus.noReviewRequests', language)}</p>
      ) : null}

      {authorized && requests.length ? (
        <ul className="campus-review-list">
          {requests.map((request) => {
            const draft = drafts[request.id] ?? makeDraft(request)
            const isPending = request.status === 'pending'
            return (
              <li className="card campus-review-item" key={request.id}>
                <div className="campus-review-item__heading">
                  <div>
                    <p className="eyebrow">{new Date(request.created_at).toLocaleString()}</p>
                    <h2>{request.campus_name}</h2>
                    <p>{request.university_name} · {request.city}</p>
                  </div>
                  <span className={`campus-request-status campus-request-status--${request.status}`}>
                    {t(`campus.status.${request.status}`, language)}
                  </span>
                </div>

                {request.details ? (
                  <div className="campus-review-request-details">
                    <strong>{t('campus.requesterDetails', language)}</strong>
                    <p>{request.details}</p>
                  </div>
                ) : null}

                {isPending ? (
                  <form className="campus-review-form" onSubmit={(event) => reviewRequest(event, request, 'approve')}>
                    <label className="campus-field">
                      <span>{t('campus.universityLabel', language)}</span>
                      <input
                        maxLength={160}
                        onChange={(event) => updateDraft(request.id, 'universityName', event.target.value)}
                        required
                        value={draft.universityName}
                      />
                    </label>
                    <label className="campus-field">
                      <span>{t('campus.campusLabel', language)}</span>
                      <input
                        maxLength={160}
                        onChange={(event) => updateDraft(request.id, 'campusName', event.target.value)}
                        required
                        value={draft.campusName}
                      />
                    </label>
                    <label className="campus-field">
                      <span>{t('campus.cityLabel', language)}</span>
                      <input
                        maxLength={120}
                        onChange={(event) => updateDraft(request.id, 'city', event.target.value)}
                        required
                        value={draft.city}
                      />
                    </label>
                    <label className="campus-field campus-field--wide">
                      <span>{t('campus.reviewerNotes', language)}</span>
                      <textarea
                        maxLength={2000}
                        onChange={(event) => updateDraft(request.id, 'notes', event.target.value)}
                        rows={3}
                        value={draft.notes}
                      />
                    </label>
                    <div className="campus-review-actions">
                      <Button disabled={savingId === request.id} type="submit">
                        {savingId === request.id ? t('campus.savingReview', language) : t('campus.approveAndAdd', language)}
                      </Button>
                      <Button
                        disabled={savingId === request.id}
                        onClick={(event) => reviewRequest(event, request, 'reject')}
                        type="button"
                        variant="outline"
                      >
                        {t('campus.rejectRequest', language)}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="campus-review-outcome">
                    {request.status === 'approved' ? (
                      <p>
                        {t('campus.addedAs', language)}: {request.approved_university_name} · {request.approved_campus_name}, {request.approved_city}
                      </p>
                    ) : null}
                    {request.review_notes ? (
                      <p><strong>{t('campus.reviewerNotes', language)}:</strong> {request.review_notes}</p>
                    ) : null}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      ) : null}

      {authorized ? (
        <Button disabled={loading} onClick={loadRequests} type="button" variant="outline">
          {t('campus.refresh', language)}
        </Button>
      ) : null}
    </main>
  )
}
