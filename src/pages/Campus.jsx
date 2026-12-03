import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Link } from 'react-router-dom'
import { Button } from '../components/Button'
import { CampusJourney } from '../components/CampusJourney'
import { CustomSelect } from '../components/CustomSelect'
import { PresetInput } from '../components/PresetInput'
import { t } from '../i18n'
import { supabase } from '../lib/supabase'
import { CampusClasses } from './CampusClasses'
import './campus.css'

function getErrorMessage(error) {
  if (error?.code === '23505' || error?.context?.status === 409) return 'campus.duplicateRequest'
  return 'campus.requestError'
}

function CampusReviewLink({ language }) {
  const [reviewAccess, setReviewAccess] = useState('checking')

  useEffect(() => {
    let active = true
    if (!supabase) return undefined

    Promise.all([
      supabase.rpc('is_campus_reviewer'),
      supabase.rpc('is_website_admin'),
    ]).then(([reviewResult, adminResult]) => {
      if (!active) return
      if (reviewResult.data === true) setReviewAccess('allowed')
      else if (adminResult.data === true) setReviewAccess('needs-setup')
      else setReviewAccess('hidden')
    }).catch(() => {
      if (active) setReviewAccess('hidden')
    })

    return () => { active = false }
  }, [])

  if (reviewAccess === 'checking' || reviewAccess === 'hidden') return null

  return (
    <aside className={`campus-review-panel${reviewAccess === 'needs-setup' ? ' campus-review-panel--notice' : ''}`}>
      <div>
        <p className="eyebrow">{t('campus.reviewEyebrow', language)}</p>
        <h2>{t(reviewAccess === 'allowed' ? 'campus.reviewPanelTitle' : 'campus.reviewAccessSetupTitle', language)}</h2>
        <p>{t(reviewAccess === 'allowed' ? 'campus.reviewPanelDescription' : 'campus.reviewAccessSetupDescription', language)}</p>
      </div>
      {reviewAccess === 'allowed' ? (
        <Link className="button button--outline" to="/campus/review">{t('campus.openReviewQueue', language)}</Link>
      ) : null}
    </aside>
  )
}

export function CampusPage({ language, embedded = false }) {
  const { user } = useAuth()
  const [universities, setUniversities] = useState([])
  const [campuses, setCampuses] = useState([])
  const [campusId, setCampusId] = useState('')
  const [savedCampusId, setSavedCampusId] = useState('')
  const [campusSelectorOpen, setCampusSelectorOpen] = useState(true)
  const [selectedUniversityId, setSelectedUniversityId] = useState('')
  const [requests, setRequests] = useState([])
  const [universitySearch, setUniversitySearch] = useState('')
  const [requestFormOpen, setRequestFormOpen] = useState(false)
  const [universityName, setUniversityName] = useState('')
  const [requestedCampusName, setRequestedCampusName] = useState('')
  const [city, setCity] = useState('')
  const [details, setDetails] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingCampus, setSavingCampus] = useState(false)
  const [submittingRequest, setSubmittingRequest] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const loadCampusData = useCallback(async () => {
    if (!supabase || !user) return
    setLoading(true)
    setErrorMessage('')

    try {
      const [universityResult, profileResult, requestResult] = await Promise.all([
        supabase.from('universities').select('id, name').eq('is_active', true).order('name'),
        supabase.from('profiles').select('campus_id').eq('id', user.id).maybeSingle(),
        supabase
          .from('campus_requests')
          .select('id, university_name, campus_name, city, status, created_at')
          .eq('requested_by', user.id)
          .order('created_at', { ascending: false }),
      ])

      const failedResult = [universityResult, profileResult, requestResult].find((result) => result.error)
      if (failedResult) throw failedResult.error

      const universityRows = universityResult.data ?? []
      const savedCampusId = profileResult.data?.campus_id ?? ''
      let campusRows = []
      setUniversities(universityRows)
      setRequests(requestResult.data ?? [])

      if (universityRows.length) {
        const campusResult = await supabase
          .from('campuses')
          .select('id, university_id, name, city')
          .eq('is_active', true)
          .in('university_id', universityRows.map((university) => university.id))
          .order('name')
        if (campusResult.error) throw campusResult.error
        campusRows = campusResult.data ?? []
      }
      setCampuses(campusRows)
      const savedCampus = campusRows.find((campus) => campus.id === savedCampusId)
      const savedUniversity = universityRows.find((university) => university.id === savedCampus?.university_id)
      setCampusId(savedCampus?.id ?? '')
      setSavedCampusId(savedCampus?.id ?? '')
      setCampusSelectorOpen(!savedCampus)
      setSelectedUniversityId(savedUniversity?.id ?? '')
      setUniversitySearch(savedUniversity?.name ?? '')
    } catch (error) {
      console.error('Could not load campus directory:', error)
      setErrorMessage(t('campus.loadError', language))
    } finally {
      setLoading(false)
    }
  }, [language, user])

  useEffect(() => {
    loadCampusData()
  }, [loadCampusData])

  const matchingUniversities = useMemo(() => {
    const normalizedSearch = universitySearch.trim().toLocaleLowerCase()
    return universities.filter((university) => (
      university.name.toLocaleLowerCase().includes(normalizedSearch)
    ))
  }, [universities, universitySearch])

  const selectedUniversityCampuses = useMemo(() => (
    campuses.filter((campus) => campus.university_id === selectedUniversityId)
  ), [campuses, selectedUniversityId])

  const campusOptions = useMemo(() => [
    { value: '', label: t('campus.selectCampus', language), disabled: true },
    ...selectedUniversityCampuses.map((campus) => ({
      value: campus.id,
      label: `${campus.name} · ${campus.city}`,
    })),
  ], [language, selectedUniversityCampuses])

  const currentCampus = campuses.find((campus) => campus.id === savedCampusId)
  const currentUniversity = universities.find((university) => university.id === currentCampus?.university_id)

  const selectUniversity = (universityNameValue) => {
    const university = universities.find((item) => item.name === universityNameValue)
    if (!university) return
    const universityCampuses = campuses.filter((campus) => campus.university_id === university.id)
    setUniversitySearch(university.name)
    setSelectedUniversityId(university.id)
    setCampusId(universityCampuses.length === 1 ? universityCampuses[0].id : '')
  }

  const saveCampus = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')
    setSavingCampus(true)
    try {
      const { error } = await supabase.rpc('set_my_campus', { p_campus_id: campusId })
      if (error) throw error
      setSavedCampusId(campusId)
      setCampusSelectorOpen(false)
      setSuccessMessage(t('campus.selectionSaved', language))
    } catch (error) {
      console.error('Could not save campus selection:', error)
      setErrorMessage(t('campus.selectionError', language))
    } finally {
      setSavingCampus(false)
    }
  }

  const submitCampusRequest = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')
    setSubmittingRequest(true)

    try {
      const { data, error } = await supabase.functions.invoke('campus-request-notification', {
        body: { universityName, campusName: requestedCampusName, city, details },
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      setSuccessMessage(t(data?.notificationSent ? 'campus.requestSent' : 'campus.requestSavedWithoutNotification', language))
      setUniversityName('')
      setRequestedCampusName('')
      setCity('')
      setDetails('')
      setRequestFormOpen(false)
      await loadCampusData()
    } catch (error) {
      console.error('Could not submit campus request:', error)
      setErrorMessage(t(getErrorMessage(error), language))
    } finally {
      setSubmittingRequest(false)
    }
  }

  return (
    <div id={embedded ? 'campus-settings' : undefined} className={`campus-page${embedded ? ' campus-page--embedded' : ''}`}>
      {!embedded ? (
        <header className="campus-page__intro">
          <p className="eyebrow">{t('campus.eyebrow', language)}</p>
          <h1>{t('campus.title', language)}</h1>
          <p>{t('campus.description', language)}</p>
        </header>
      ) : null}

      <CampusReviewLink language={language} />
      {!embedded ? <CampusJourney step={savedCampusId && savedCampusId === campusId ? 2 : 1} language={language} /> : null}

      {errorMessage ? <p className="campus-message campus-message--error" role="alert">{errorMessage}</p> : null}
      {successMessage ? <p className="campus-message campus-message--success" role="status">{successMessage}</p> : null}

      {savedCampusId && savedCampusId === campusId && !campusSelectorOpen ? (
        <section className="card campus-current-selection" aria-label={t('campus.directoryTitle', language)}>
          <Button
            aria-controls="campus-directory-panel"
            aria-expanded={campusSelectorOpen}
            className="campus-current-selection__button"
            onClick={() => setCampusSelectorOpen(true)}
            type="button"
            variant="outline"
          >
            <span><span className="eyebrow">{t('campus.currentUniversity', language)}</span>{currentUniversity?.name}</span>
            <span><span className="eyebrow">{t('campus.currentCampus', language)}</span>{currentCampus?.name} · {currentCampus?.city}</span>
            <span className="campus-current-selection__action">{t('campus.changeSelection', language)}</span>
          </Button>
        </section>
      ) : (
        <section className="card campus-card" id="campus-directory-panel" aria-labelledby="campus-directory-title">
          <div className="campus-card__heading">
            <div>
              <p className="eyebrow">{t('campus.directoryEyebrow', language)}</p>
              <h2 id="campus-directory-title">{t('campus.directoryTitle', language)}</h2>
            </div>
            <p>{t('campus.directoryDescription', language)}</p>
          </div>

          {loading ? <p role="status">{t('campus.loading', language)}</p> : (
            <form className="campus-selection" onSubmit={saveCampus}>
              {universities.length ? (
                <>
                  <label className="campus-field">
                    <span>{t('campus.searchUniversityLabel', language)}</span>
                    <PresetInput
                      id="campus-university-search"
                      onChange={(value) => {
                        setUniversitySearch(value)
                        setSelectedUniversityId('')
                        setCampusId('')
                      }}
                      onSelect={selectUniversity}
                      options={universities.map((university) => university.name)}
                      placeholder={t('campus.searchUniversityPlaceholder', language)}
                      type="search"
                      value={universitySearch}
                    />
                  </label>
                  {universitySearch.trim() && !matchingUniversities.length ? (
                    <p className="campus-empty">{t('campus.noUniversitiesFound', language)}</p>
                  ) : null}
                  {selectedUniversityId && selectedUniversityCampuses.length === 1 ? (
                    <p className="campus-main-campus">
                      {t('campus.singleMainCampus', language)} <strong>{selectedUniversityCampuses[0].name}</strong>
                    </p>
                  ) : null}
                  {selectedUniversityId && selectedUniversityCampuses.length > 1 ? (
                    <label className="campus-field campus-field--wide">
                      <span>{t('campus.selectLabel', language)}</span>
                      <CustomSelect
                        ariaLabel={t('campus.selectLabel', language)}
                        id="campus-location-select"
                        onChange={setCampusId}
                        options={campusOptions}
                        value={campusId}
                      />
                    </label>
                  ) : null}
                  {selectedUniversityId && !selectedUniversityCampuses.length ? (
                    <p className="campus-empty">{t('campus.noCampusesForUniversity', language)}</p>
                  ) : null}
                </>
              ) : <p className="campus-empty">{t('campus.emptyDirectory', language)}</p>}
              <div className="campus-selection__actions">
                <Button disabled={savingCampus || loading || !campusId} type="submit">
                  {savingCampus ? t('campus.saving', language) : t('campus.saveSelection', language)}
                </Button>
                {savedCampusId ? (
                  <Button
                    onClick={() => {
                      setCampusId(savedCampusId)
                      setSelectedUniversityId(currentUniversity?.id ?? '')
                      setUniversitySearch(currentUniversity?.name ?? '')
                      setCampusSelectorOpen(false)
                    }}
                    type="button"
                    variant="outline"
                  >
                    {t('campus.cancelSelectionChange', language)}
                  </Button>
                ) : null}
              </div>
            </form>
          )}
        </section>
      )}

      {savedCampusId && savedCampusId === campusId ? (
        <CampusClasses campusId={savedCampusId} language={language} compact={embedded} />
      ) : null}

      <details className="campus-secondary-options">
        <summary>{t('campus.secondaryOptions', language)}</summary>

        <div className="campus-request-panel" id="campus-request-panel">
        {!requestFormOpen ? (
          <Button
            aria-controls="campus-request-panel"
            aria-expanded={requestFormOpen}
            className="campus-request-toggle"
            onClick={() => setRequestFormOpen(true)}
            type="button"
            variant="outline"
          >
            {t('campus.openRequestForm', language)}
          </Button>
        ) : (
          <section className="card campus-card" aria-labelledby="campus-request-title">
            <div className="campus-card__heading">
              <div>
                <p className="eyebrow">{t('campus.requestEyebrow', language)}</p>
                <h2 id="campus-request-title">{t('campus.requestTitle', language)}</h2>
              </div>
              <Button onClick={() => setRequestFormOpen(false)} type="button" variant="outline">
                {t('campus.closeRequestForm', language)}
              </Button>
            </div>
            <p>{t('campus.requestDescription', language)}</p>
            <form className="campus-request-form" onSubmit={submitCampusRequest}>
              <label className="campus-field">
                <span>{t('campus.universityLabel', language)}</span>
                <input maxLength={160} onChange={(event) => setUniversityName(event.target.value)} required value={universityName} />
              </label>
              <label className="campus-field">
                <span>{t('campus.campusLabel', language)}</span>
                <input maxLength={160} onChange={(event) => setRequestedCampusName(event.target.value)} required value={requestedCampusName} />
              </label>
              <label className="campus-field">
                <span>{t('campus.cityLabel', language)}</span>
                <input maxLength={120} onChange={(event) => setCity(event.target.value)} required value={city} />
              </label>
              <label className="campus-field campus-field--wide">
                <span>{t('campus.detailsLabel', language)}</span>
                <textarea maxLength={2000} onChange={(event) => setDetails(event.target.value)} rows={4} value={details} />
              </label>
              <p className="campus-form-note">{t('campus.requestPrivacy', language)}</p>
              <Button disabled={submittingRequest} type="submit">
                {submittingRequest ? t('campus.submitting', language) : t('campus.submitRequest', language)}
              </Button>
            </form>
          </section>
        )}
      </div>

      {requests.length ? (
        <details className="campus-requests-disclosure">
          <summary>{t('campus.myRequests', language)} <span>{requests.length}</span></summary>
          <section className="campus-requests" aria-labelledby="campus-requests-title">
            <div className="campus-requests__heading">
              <h2 id="campus-requests-title">{t('campus.myRequests', language)}</h2>
              <Button disabled={loading} onClick={loadCampusData} type="button" variant="outline">
                {t('campus.refresh', language)}
              </Button>
            </div>
            <ul className="campus-request-list">
              {requests.map((request) => (
                <li className="card campus-request-item" key={request.id}>
                  <div>
                    <strong>{request.campus_name}</strong>
                    <span>{request.university_name} · {request.city}</span>
                  </div>
                  <span className={`campus-request-status campus-request-status--${request.status}`}>
                    {t(`campus.status.${request.status}`, language)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </details>
      ) : null}
      </details>
    </div>
  )
}
