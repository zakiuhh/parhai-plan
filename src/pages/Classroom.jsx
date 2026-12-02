import { Component, useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowCircleLeft, ArrowCircleRight } from '@doodle-icons/react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../components/Button'
import { BellIcon } from '../components/Icons'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { t } from '../i18n'
import { supabase } from '../lib/supabase'
import './classroom.css'

const allowedDocumentHosts = new Set([
  'drive.google.com',
  'docs.google.com',
  'mediafire.com',
  'www.mediafire.com',
  'mega.nz',
  'www.mega.nz',
])
const classroomTabs = ['overview', 'notifications', 'announcements', 'resources', 'events', 'threads']

function normalizeDocumentUrl(value) {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' || !allowedDocumentHosts.has(url.hostname.toLowerCase())) return null
    if (url.username || url.password || (url.pathname === '/' && !url.search)) return null
    return url.href
  } catch {
    return null
  }
}

class ClassroomErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error) {
    console.error('Classroom page crashed:', error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="classroom-page">
          <Link className="campus-review-back" to="/campus">{t('classroom.backToCampus', this.props.language)}</Link>
          <section className="card classroom-notice" role="alert">
            <h1>{t('classroom.renderErrorTitle', this.props.language)}</h1>
            <p>{t('classroom.renderError', this.props.language)}</p>
          </section>
        </div>
      )
    }
    return this.props.children
  }
}

function isMissingClassroomSchema(error) {
  return ['42P01', 'PGRST202', 'PGRST204', 'PGRST205'].includes(error?.code)
    || /relation .* does not exist|could not find .* (table|function).*schema cache/i.test(error?.message ?? '')
}

export function ClassroomPage({ language }) {
  return (
    <ClassroomErrorBoundary language={language}>
      <ClassroomContent language={language} />
    </ClassroomErrorBoundary>
  )
}

function ClassroomContent({ language }) {
  const { classId } = useParams()
  const { user } = useAuth()
  const [classroom, setClassroom] = useState(null)
  const [classDetails, setClassDetails] = useState({ name: '', section: '', description: '' })
  const [role, setRole] = useState('student')
  const [canManage, setCanManage] = useState(false)
  const [announcements, setAnnouncements] = useState([])
  const [resources, setResources] = useState([])
  const [events, setEvents] = useState([])
  const [threads, setThreads] = useState([])
  const [members, setMembers] = useState([])
  const [memberEmail, setMemberEmail] = useState('')
  const [newStudentName, setNewStudentName] = useState('')
  const [newStudentEmail, setNewStudentEmail] = useState('')
  const [studentCredentials, setStudentCredentials] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [notificationError, setNotificationError] = useState('')
  const [activeTab, setActiveTab] = useState('overview')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [selectedAnnouncementId, setSelectedAnnouncementId] = useState('')
  const [selectedThreadId, setSelectedThreadId] = useState('')
  const [threadPosts, setThreadPosts] = useState([])
  const [announcementTitle, setAnnouncementTitle] = useState('')
  const [announcementBody, setAnnouncementBody] = useState('')
  const [resourceTitle, setResourceTitle] = useState('')
  const [resourceUrl, setResourceUrl] = useState('')
  const [eventTitle, setEventTitle] = useState('')
  const [eventDescription, setEventDescription] = useState('')
  const [eventStart, setEventStart] = useState('')
  const [eventEnd, setEventEnd] = useState('')
  const [eventLocation, setEventLocation] = useState('')
  const [threadSubject, setThreadSubject] = useState('')
  const [threadTitle, setThreadTitle] = useState('')
  const [replyBody, setReplyBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [accessDenied, setAccessDenied] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [loadErrorKey, setLoadErrorKey] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionErrorDetail, setActionErrorDetail] = useState('')
  const [notice, setNotice] = useState('')
  const [pendingConfirmation, setPendingConfirmation] = useState(null)

  const loadClassroom = useCallback(async () => {
    if (!supabase || !classId || !user) return
    setLoading(true)
    setClassroom(null)
    setAccessDenied(false)
    setLoadError('')
    setLoadErrorKey('')

    try {
      const classResult = await supabase
        .from('campus_classes')
        .select('id, campus_id, name, section, description')
        .eq('id', classId)
        .eq('is_active', true)
        .maybeSingle()
      if (classResult.error) throw classResult.error
      if (!classResult.data) throw new Error('This class is unavailable.')

      const [membershipResult, managerResult, websiteAdminResult] = await Promise.all([
        supabase
          .from('campus_class_memberships')
          .select('role, status')
          .eq('class_id', classId)
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase.rpc('is_class_manager', { p_class_id: classId }),
        supabase.rpc('is_website_admin'),
      ])
      if (membershipResult.error) throw membershipResult.error
      if (managerResult.error) throw managerResult.error
      if (websiteAdminResult.error) throw websiteAdminResult.error

      const currentRole = membershipResult.data?.role ?? 'student'
      const isManager = managerResult.data === true
      const isWebsiteAdmin = websiteAdminResult.data === true
      const isActiveMember = membershipResult.data?.status === 'active'
      if (!isManager && !isActiveMember) {
        setClassroom(classResult.data)
        setClassDetails({
          name: classResult.data.name,
          section: classResult.data.section ?? '',
          description: classResult.data.description ?? '',
        })
        setCanManage(false)
        setAccessDenied(true)
        setLoadErrorKey('classroom.accessDeniedTitle')
        setLoadError(t('classroom.accessDenied', language))
        return
      }

      const [announcementResult, resourceResult, eventResult, threadResult, memberResult] = await Promise.all([
        supabase.from('class_announcements').select('id, title, body, author_id, created_at')
          .eq('class_id', classId).order('created_at', { ascending: false }),
        supabase.from('class_resources').select('id, title, file_name, storage_path, content_type, byte_size, resource_url, created_at')
          .eq('class_id', classId).order('created_at', { ascending: false }),
        supabase.from('class_events').select('id, title, description, starts_at, ends_at, location')
          .eq('class_id', classId).order('starts_at'),
        supabase.from('class_subject_threads').select('id, subject, title, is_closed, created_at')
          .eq('class_id', classId).order('created_at', { ascending: false }),
        isManager
          ? supabase.rpc('get_class_members_for_manager', { p_class_id: classId })
          : Promise.resolve({ data: [], error: null }),
      ])
      const contentError = [announcementResult, resourceResult, eventResult, threadResult, memberResult]
        .find((result) => result.error)
      if (contentError) throw contentError.error

      setClassroom(classResult.data)
      setClassDetails({
        name: classResult.data.name,
        section: classResult.data.section ?? '',
        description: classResult.data.description ?? '',
      })
      setRole(isWebsiteAdmin ? 'website_admin' : currentRole)
      setCanManage(isManager)
      setAnnouncements(announcementResult.data ?? [])
      setResources(resourceResult.data ?? [])
      setEvents(eventResult.data ?? [])
      setThreads(threadResult.data ?? [])
      setMembers(memberResult.data ?? [])
    } catch (error) {
      setMembers([])
      console.error('Could not load classroom:', error)
      const errorKey = isMissingClassroomSchema(error) ? 'classroom.migrationRequired' : 'classroom.loadError'
      setLoadErrorKey(isMissingClassroomSchema(error) ? 'classroom.migrationRequiredTitle' : 'classroom.loadProblemTitle')
      setLoadError(t(errorKey, language))
    } finally {
      setLoading(false)
    }
  }, [classId, language, user])

  const loadNotifications = useCallback(async () => {
    if (!supabase || !classId || !user) return
    const { data, error } = await supabase.from('class_notifications')
      .select('id, kind, content_id, title, preview, created_at, read_at')
      .eq('class_id', classId)
      .eq('recipient_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30)
    if (error) {
      console.error('Could not load classroom notifications:', error)
      setNotificationError(t(isMissingClassroomSchema(error) ? 'classroom.notificationsNotReady' : 'classroom.notificationsError', language))
      return
    }
    setNotifications(data ?? [])
    setNotificationError('')
  }, [classId, language, user])

  useEffect(() => {
    setActiveTab('overview')
  }, [classId])

  useEffect(() => {
    loadClassroom()
  }, [loadClassroom])

  useEffect(() => {
    if (!classroom || !user) return undefined
    loadNotifications()
    const intervalId = window.setInterval(loadNotifications, 45000)
    return () => window.clearInterval(intervalId)
  }, [classroom?.id, loadNotifications, user])

  useEffect(() => {
    if (activeTab !== 'announcements' || !selectedAnnouncementId) return undefined
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`class-announcement-${selectedAnnouncementId}`)?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'center',
      })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [activeTab, selectedAnnouncementId])

  useEffect(() => {
    if (!threads.length) {
      setSelectedThreadId('')
      return
    }
    if (!threads.some((thread) => thread.id === selectedThreadId)) {
      setSelectedThreadId(threads[0].id)
    }
  }, [selectedThreadId, threads])

  useEffect(() => {
    if (!selectedThreadId || !supabase) {
      setThreadPosts([])
      return undefined
    }
    let active = true
    supabase.from('class_thread_posts').select('id, author_id, body, created_at')
      .eq('thread_id', selectedThreadId).order('created_at')
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          console.error('Could not load subject thread posts:', error)
          setActionError(t('classroom.loadError', language))
          return
        }
        setThreadPosts(data ?? [])
      })
    return () => { active = false }
  }, [language, selectedThreadId])

  const selectedThread = useMemo(
    () => threads.find((thread) => thread.id === selectedThreadId),
    [selectedThreadId, threads],
  )

  const runAction = async (action, successKey) => {
    setSaving(true)
    setActionError('')
    setActionErrorDetail('')
    setNotice('')
    try {
      await action()
      if (successKey) setNotice(t(successKey, language))
      await loadClassroom()
      await loadNotifications()
    } catch (error) {
      console.error('Classroom action failed:', error)
      const errorDetail = [error?.code, error?.statusCode ?? error?.status, error?.message]
        .filter(Boolean).join(' · ').slice(0, 500)
      setActionErrorDetail(errorDetail)
      setActionError(t(isMissingClassroomSchema(error) ? 'classroom.migrationRequired' : 'classroom.actionError', language))
    } finally {
      setSaving(false)
    }
  }

  const publishAnnouncement = (event) => {
    event.preventDefault()
    runAction(async () => {
      const { error } = await supabase.from('class_announcements').insert({
        class_id: classId,
        author_id: user.id,
        title: announcementTitle,
        body: announcementBody,
      })
      if (error) throw error
      setAnnouncementTitle('')
      setAnnouncementBody('')
    }, 'classroom.announcementPublished')
  }

  const shareResource = (event) => {
    event.preventDefault()
    const normalizedUrl = normalizeDocumentUrl(resourceUrl)
    if (resourceTitle.trim().length < 2) {
      setActionError(t('classroom.resourceTitleRequired', language))
      return
    }
    if (!normalizedUrl) {
      setActionError(t('classroom.invalidDocumentLink', language))
      return
    }
    setActionErrorDetail('')
    runAction(async () => {
      const { error } = await supabase.from('class_resources').insert({
        class_id: classId,
        uploaded_by: user.id,
        title: resourceTitle.trim(),
        file_name: resourceTitle.trim(),
        storage_path: null,
        content_type: null,
        byte_size: null,
        resource_url: normalizedUrl,
      })
      if (error) throw error
      setResourceTitle('')
      setResourceUrl('')
    }, 'classroom.resourceShared')
  }

  const createEvent = (event) => {
    event.preventDefault()
    runAction(async () => {
      const startsAt = new Date(eventStart)
      const endsAt = eventEnd ? new Date(eventEnd) : null
      if (Number.isNaN(startsAt.getTime()) || (endsAt && endsAt < startsAt)) {
        throw new Error('Check the event start and end times.')
      }
      const { error } = await supabase.from('class_events').insert({
        class_id: classId,
        created_by: user.id,
        title: eventTitle,
        description: eventDescription,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt?.toISOString() ?? null,
        location: eventLocation,
      })
      if (error) throw error
      setEventTitle('')
      setEventDescription('')
      setEventStart('')
      setEventEnd('')
      setEventLocation('')
    }, 'classroom.eventAdded')
  }

  const saveClassDetails = (event) => {
    event.preventDefault()
    runAction(async () => {
      const { data, error } = await supabase.from('campus_classes')
        .update({
          name: classDetails.name.trim(),
          section: classDetails.section.trim(),
          description: classDetails.description.trim(),
        })
        .eq('id', classId)
        .select('id')
        .maybeSingle()
      if (error) throw error
      if (!data) throw new Error('You do not have permission to update this class.')
    }, 'classroom.classDetailsSaved')
  }

  const createThread = (event) => {
    event.preventDefault()
    runAction(async () => {
      const { data, error } = await supabase.from('class_subject_threads').insert({
        class_id: classId,
        created_by: user.id,
        subject: threadSubject,
        title: threadTitle,
      }).select('id').single()
      if (error) throw error
      setThreadSubject('')
      setThreadTitle('')
      setSelectedThreadId(data.id)
    }, 'classroom.threadCreated')
  }

  const replyToThread = (event) => {
    event.preventDefault()
    if (!selectedThreadId) return
    runAction(async () => {
      const { error } = await supabase.from('class_thread_posts').insert({
        thread_id: selectedThreadId,
        author_id: user.id,
        body: replyBody,
      })
      if (error) throw error
      setReplyBody('')
      const { data, error: postsError } = await supabase.from('class_thread_posts')
        .select('id, author_id, body, created_at').eq('thread_id', selectedThreadId).order('created_at')
      if (postsError) throw postsError
      setThreadPosts(data ?? [])
    }, 'classroom.replyAdded')
  }

  const closeThread = (threadId) => runAction(async () => {
    const { error } = await supabase.from('class_subject_threads').update({ is_closed: true }).eq('id', threadId)
    if (error) throw error
  }, 'classroom.threadClosed')

  const requestConfirmation = (messageKey, confirmLabelKey, onConfirm) => {
    setPendingConfirmation({
      message: t(messageKey, language),
      confirmLabel: t(confirmLabelKey, language),
      onConfirm,
    })
  }

  const confirmPendingAction = () => {
    const action = pendingConfirmation?.onConfirm
    setPendingConfirmation(null)
    action?.()
  }

  const deleteAnnouncement = (announcementId) => requestConfirmation(
    'classroom.confirmDeleteAnnouncement',
    'classroom.deleteContent',
    () => runAction(async () => {
      const { data, error } = await supabase.from('class_announcements').delete()
        .eq('id', announcementId).select('id').maybeSingle()
      if (error) throw error
      if (!data) throw new Error('Announcement could not be deleted.')
    }, 'classroom.announcementDeleted'),
  )

  const deleteResource = (resource) => requestConfirmation(
    'classroom.confirmDeleteResource',
    'classroom.deleteContent',
    () => runAction(async () => {
      const { data, error } = await supabase.from('class_resources').delete()
        .eq('id', resource.id).select('storage_path').maybeSingle()
      if (error) throw error
      if (!data) throw new Error('Document could not be deleted.')
      if (data.storage_path) {
        const { error: storageError } = await supabase.storage.from('class-documents').remove([data.storage_path])
        if (storageError) {
          console.error('Document record was deleted but its storage file could not be removed:', storageError.message)
          setActionError(t('classroom.resourceCleanupWarning', language))
        }
      }
    }, 'classroom.resourceDeleted'),
  )

  const deleteEvent = (eventId) => requestConfirmation(
    'classroom.confirmDeleteEvent',
    'classroom.deleteContent',
    () => runAction(async () => {
      const { data, error } = await supabase.from('class_events').delete()
        .eq('id', eventId).select('id').maybeSingle()
      if (error) throw error
      if (!data) throw new Error('Class event could not be deleted.')
    }, 'classroom.eventDeleted'),
  )

  const deleteThread = (threadId) => requestConfirmation(
    'classroom.confirmDeleteThread',
    'classroom.deleteContent',
    () => runAction(async () => {
      const { data, error } = await supabase.from('class_subject_threads').delete()
        .eq('id', threadId).select('id').maybeSingle()
      if (error) throw error
      if (!data) throw new Error('Subject thread could not be deleted.')
      setSelectedThreadId('')
      setThreadPosts([])
    }, 'classroom.threadDeleted'),
  )

  const createStudentAccount = async (event) => {
    event.preventDefault()
    setSaving(true)
    setActionError('')
    setActionErrorDetail('')
    setNotice('')
    setStudentCredentials(null)
    try {
      const { data, error } = await supabase.functions.invoke('manage-users', {
        body: {
          action: 'create-class-student',
          classId,
          displayName: newStudentName.trim(),
          email: newStudentEmail.trim(),
        },
      })
      if (error) {
        const responseData = error.context && typeof error.context.clone === 'function'
          ? await error.context.clone().json().catch(() => null)
          : null
        throw new Error(responseData?.error || error.message)
      }
      if (data?.error) throw new Error(data.error)
      if (!data?.email || !data?.temporaryPassword) throw new Error('Student account setup returned incomplete credentials')
      setStudentCredentials({ email: data.email, password: data.temporaryPassword })
      setNewStudentName('')
      setNewStudentEmail('')
      await loadClassroom()
    } catch (error) {
      console.error('Could not create a student account:', error)
      setActionError(t('classroom.createStudentError', language))
    } finally {
      setSaving(false)
    }
  }

  const addStudent = (event) => {
    event.preventDefault()
    runAction(async () => {
      const { error } = await supabase.rpc('add_class_student', {
        p_class_id: classId,
        p_email: memberEmail.trim(),
      })
      if (error) throw error
      setMemberEmail('')
    }, 'classroom.studentAdded')
  }

  const removeStudent = (membershipId) => requestConfirmation(
    'classroom.confirmRemoveStudent',
    'classroom.removeStudent',
    () => runAction(async () => {
      const { error } = await supabase.rpc('remove_class_student', { p_membership_id: membershipId })
      if (error) throw error
    }, 'classroom.studentRemoved'),
  )

  const markNotificationRead = async (notification) => {
    if (notification.read_at) return true
    const readAt = new Date().toISOString()
    const { error } = await supabase.from('class_notifications')
      .update({ read_at: readAt })
      .eq('id', notification.id)
    if (error) {
      setActionError(t('classroom.notificationsError', language))
      return false
    }
    setNotifications((current) => current.map((item) => (
      item.id === notification.id ? { ...item, read_at: readAt } : item
    )))
    return true
  }

  const openNotification = async (notification) => {
    setActiveTab(notification.kind === 'announcement' ? 'announcements' : 'threads')
    if (notification.kind === 'announcement') setSelectedAnnouncementId(notification.content_id)
    else setSelectedThreadId(notification.content_id)
    await markNotificationRead(notification)
  }

  const markAllNotificationsRead = async () => {
    const readAt = new Date().toISOString()
    const { error } = await supabase.from('class_notifications')
      .update({ read_at: readAt })
      .eq('class_id', classId)
      .eq('recipient_id', user.id)
      .is('read_at', null)
    if (error) {
      setActionError(t('classroom.notificationsError', language))
      return
    }
    setNotifications((current) => current.map((item) => ({ ...item, read_at: item.read_at ?? readAt })))
  }

  const unreadNotifications = notifications.filter((item) => !item.read_at)
  const readNotifications = notifications.filter((item) => item.read_at)
  const unreadNotificationCount = unreadNotifications.length
  const activeStudents = members.filter((member) => member.status === 'active' && member.role === 'student')
  const renderNotificationCard = (notification) => (
    <li key={notification.id}>
      <button
        className={`classroom-notification${notification.read_at ? '' : ' classroom-notification--unread'}`}
        onClick={() => openNotification(notification)}
        type="button"
      >
        <span className="classroom-notification__icon" aria-hidden="true"><BellIcon /></span>
        <span className="classroom-notification__content">
          <span className="classroom-notification__meta">
            {t(`classroom.notificationKinds.${notification.kind}`, language)}
            {!notification.read_at ? <strong>{t('classroom.notificationNewLabel', language)}</strong> : null}
          </span>
          <strong>{notification.title}</strong>
          {notification.preview ? <span>{notification.preview}</span> : null}
          <span className="classroom-notification__footer">
            <time dateTime={notification.created_at}>{new Date(notification.created_at).toLocaleString()}</time>
            <span>{t('classroom.viewSection', language)} →</span>
          </span>
        </span>
      </button>
    </li>
  )


  const openResource = async (resource) => {
    setActionError('')
    setActionErrorDetail('')
    if (resource.resource_url) {
      window.open(resource.resource_url, '_blank', 'noopener,noreferrer')
      return
    }
    const { data, error } = await supabase.storage.from('class-documents')
      .createSignedUrl(resource.storage_path, 60, { download: resource.file_name })
    if (error) {
      console.error('Could not open class document:', error)
      setActionError(t('classroom.actionError', language))
      return
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  if (loading) return <div className="classroom-page"><p role="status">{t('classroom.loading', language)}</p></div>
  if (loadError && (!classroom || accessDenied)) {
    return (
      <div className="classroom-page">
        <Link className="campus-review-back" to="/campus">{t('classroom.backToCampus', language)}</Link>
        <section className="card classroom-notice" role="alert">
          <h1>{t(loadErrorKey || 'classroom.loadProblemTitle', language)}</h1>
          <p>{loadError}</p>
        </section>
      </div>
    )
  }

  return (
    <div className="classroom-page">
      <header className="classroom-dashboard-header">
        <div className="classroom-dashboard-header__identity">
          <Link className="classroom-campus-link" to="/campus">{t('classroom.backToCampus', language)}</Link>
          <p className="eyebrow">{t('classroom.eyebrow', language)}</p>
          <h1>{classroom?.name}{classroom?.section ? <span> · {classroom.section}</span> : null}</h1>
          {classroom?.description ? <p>{classroom.description}</p> : null}
        </div>
        <div className="classroom-dashboard-header__actions">
          <Button
            aria-controls="classroom-sidebar"
            aria-expanded={sidebarOpen}
            aria-label={t(sidebarOpen ? 'classroom.collapseSidebar' : 'classroom.expandSidebar', language)}
            className="classroom-sidebar-toggle"
            onClick={() => setSidebarOpen((open) => !open)}
            title={t(sidebarOpen ? 'classroom.collapseSidebar' : 'classroom.expandSidebar', language)}
            type="button"
            variant="outline"
          >
            {sidebarOpen ? <ArrowCircleLeft aria-hidden="true" size={22} /> : <ArrowCircleRight aria-hidden="true" size={22} />}
            <span className="classroom-sidebar-toggle__label">{t(sidebarOpen ? 'classroom.collapseSidebar' : 'classroom.expandSidebar', language)}</span>
          </Button>
          <span className="classroom-role">{t(`classroom.roles.${role === 'website_admin' ? 'websiteAdmin' : canManage && role === 'cr' ? 'cr' : canManage ? 'admin' : 'student'}`, language)}</span>
          <Button
            aria-pressed={activeTab === 'notifications'}
            aria-label={`${t('classroom.notifications', language)}${unreadNotificationCount ? `, ${unreadNotificationCount} ${t('classroom.unread', language)}` : ''}`}
            className={`classroom-notifications__toggle${activeTab === 'notifications' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('notifications')}
            type="button"
            variant="outline"
          >
            <BellIcon className="classroom-notifications__icon" /> {t('classroom.notifications', language)}
            {unreadNotificationCount ? <span className="classroom-notifications__badge">{unreadNotificationCount}</span> : null}
          </Button>
        </div>
      </header>

      {actionError || notice ? (
        <div className={`campus-message ${actionError ? 'campus-message--error' : 'campus-message--success'}`} role={actionError ? 'alert' : 'status'}>
          <p>{actionError || notice}</p>
          {actionError && actionErrorDetail ? (
            <details className="classroom-error-details">
              <summary>{t('classroom.errorDetails', language)}</summary>
              <code>{actionErrorDetail}</code>
            </details>
          ) : null}
        </div>
      ) : null}

      <div className={`classroom-dashboard${sidebarOpen ? '' : ' classroom-dashboard--sidebar-collapsed'}`}>
        <aside className="classroom-sidebar" id="classroom-sidebar">
          <div className="classroom-sidebar__class">
            <span className="classroom-sidebar__mark" aria-hidden="true">{classroom?.name?.slice(0, 1) ?? 'C'}</span>
            <span><strong>{classroom?.name}</strong><small>{classroom?.section || t('classroom.classLabel', language)}</small></span>
          </div>
          <nav className="classroom-sidebar__nav" aria-label={t('classroom.tabsLabel', language)}>
            {classroomTabs.map((tab) => (
              <button
                aria-current={activeTab === tab ? 'page' : undefined}
                className={activeTab === tab ? 'classroom-sidebar__link classroom-sidebar__link--active' : 'classroom-sidebar__link'}
                key={tab}
                onClick={() => setActiveTab(tab)}
                type="button"
              >
                <span>{t(`classroom.tabs.${tab}`, language)}</span>
                {tab === 'announcements' && announcements.length ? <small>{announcements.length}</small> : null}
                {tab === 'threads' && threads.length ? <small>{threads.length}</small> : null}
                {tab === 'notifications' && unreadNotificationCount ? <small>{unreadNotificationCount}</small> : null}
              </button>
            ))}
          </nav>
          {canManage ? (
            <div className="classroom-sidebar__management">
              <p>{t('classroom.managementLabel', language)}</p>
              {[
                ['manageClassDetails', 'manageClass'],
                ['manageAnnouncements', 'announcements'],
                ['manageDocuments', 'resources'],
                ['manageEvents', 'events'],
                ['manageThreads', 'threads'],
              ].map(([label, section]) => (
                <button
                  aria-pressed={activeTab === section}
                  className={activeTab === section ? 'classroom-sidebar__link classroom-sidebar__link--active' : 'classroom-sidebar__link'}
                  key={label}
                  onClick={() => setActiveTab(section)}
                  type="button"
                >
                  <span>{t(`classroom.${label}`, language)}</span>
                </button>
              ))}
              <button
                aria-pressed={activeTab === 'members'}
                className={activeTab === 'members' ? 'classroom-sidebar__link classroom-sidebar__link--active' : 'classroom-sidebar__link'}
                onClick={() => setActiveTab('members')}
                type="button"
              >
                <span>{t('classroom.manageStudents', language)}</span><small>{activeStudents.length}</small>
              </button>
            </div>
          ) : null}

        </aside>

        <section
          className="classroom-content"
          aria-label={activeTab === 'manageClass' ? t('classroom.manageClassDetails', language) : t(`classroom.tabs.${activeTab}`, language)}
        >
          {activeTab === 'manageClass' && canManage ? (
            <div className="classroom-section">
              <div className="classroom-section__heading">
                <div>
                  <p className="eyebrow">{t('classroom.managementLabel', language)}</p>
                  <h2>{t('classroom.classDetailsTitle', language)}</h2>
                  <p>{t('classroom.classDetailsHelp', language)}</p>
                </div>
              </div>
              <form className="classroom-form" onSubmit={saveClassDetails}>
                <label className="campus-field">
                  <span>{t('classroom.classNameLabel', language)}</span>
                  <input
                    maxLength={120}
                    minLength={2}
                    onChange={(event) => setClassDetails((current) => ({ ...current, name: event.target.value }))}
                    required
                    value={classDetails.name}
                  />
                </label>
                <label className="campus-field">
                  <span>{t('classroom.sectionLabel', language)}</span>
                  <input
                    maxLength={80}
                    onChange={(event) => setClassDetails((current) => ({ ...current, section: event.target.value }))}
                    value={classDetails.section}
                  />
                </label>
                <label className="campus-field">
                  <span>{t('classroom.descriptionLabel', language)}</span>
                  <textarea
                    maxLength={2000}
                    onChange={(event) => setClassDetails((current) => ({ ...current, description: event.target.value }))}
                    rows={4}
                    value={classDetails.description}
                  />
                </label>
                <Button disabled={saving} type="submit">
                  {saving ? t('classroom.savingClassDetails', language) : t('classroom.saveClassDetails', language)}
                </Button>
              </form>
            </div>
          ) : null}

          {activeTab === 'overview' ? (
            <div className="classroom-section">
              <div className="classroom-section__heading">
                <div><p className="eyebrow">{t('classroom.dashboardEyebrow', language)}</p><h2>{t('classroom.dashboardTitle', language)}</h2></div>
                <span className="classroom-cr-note">{t('classroom.dashboardWelcome', language)}</span>
              </div>
              <div className="classroom-overview-grid">
                {['announcements', 'resources', 'events', 'threads', ...(canManage ? ['members'] : [])].map((section) => {
                  const count = section === 'announcements' ? announcements.length
                    : section === 'resources' ? resources.length
                      : section === 'events' ? events.length
                        : section === 'threads' ? threads.length : activeStudents.length
                  return (
                    <button className="classroom-overview-card card" key={section} onClick={() => setActiveTab(section)} type="button">
                      <span>{t(`classroom.tabs.${section}`, language)}</span>
                      <strong>{count}</strong>
                      <small>{t('classroom.viewSection', language)}</small>
                    </button>
                  )
                })}
              </div>
              {announcements[0] ? (
                <article className="classroom-post card classroom-overview-announcement">
                  <div className="classroom-section__heading"><h3>{t('classroom.latestAnnouncement', language)}</h3><button className="classroom-text-link" onClick={() => setActiveTab('announcements')} type="button">{t('classroom.viewAll', language)}</button></div>
                  <strong>{announcements[0].title}</strong>
                  <time dateTime={announcements[0].created_at}>{new Date(announcements[0].created_at).toLocaleString()}</time>
                  <p>{announcements[0].body}</p>
                </article>
              ) : <p className="campus-empty">{t('classroom.emptyAnnouncements', language)}</p>}
            </div>
          ) : null}

          {activeTab === 'notifications' ? (
            <div className="classroom-section classroom-notification-center" id="classroom-notifications-section" aria-labelledby="classroom-notification-center-title">
              <div className="classroom-notification-center__heading">
                <div>
                  <p className="eyebrow">{t('classroom.notificationCenterEyebrow', language)}</p>
                  <h2 id="classroom-notification-center-title">{t('classroom.notificationCenterTitle', language)}</h2>
                  <p>{t('classroom.notificationCenterDescription', language)}</p>
                </div>
                <Button disabled={!unreadNotificationCount} onClick={markAllNotificationsRead} type="button" variant="outline">
                  {t('classroom.markAllRead', language)}
                </Button>
              </div>
              {notificationError ? <p className="classroom-notification-error" role="status">{notificationError}</p> : null}
              {notifications.length ? (
                <div className="classroom-notification-groups">
                  {unreadNotifications.length ? (
                    <section className="classroom-notification-group" aria-labelledby="classroom-new-notifications-title">
                      <h3 id="classroom-new-notifications-title">{t('classroom.notificationNewGroup', language)} <span>{unreadNotifications.length}</span></h3>
                      <ul className="classroom-notification-list">{unreadNotifications.map(renderNotificationCard)}</ul>
                    </section>
                  ) : null}
                  {readNotifications.length ? (
                    <section className="classroom-notification-group" aria-labelledby="classroom-read-notifications-title">
                      <h3 id="classroom-read-notifications-title">{t('classroom.notificationEarlierGroup', language)}</h3>
                      <ul className="classroom-notification-list">{readNotifications.map(renderNotificationCard)}</ul>
                    </section>
                  ) : null}
                </div>
              ) : !notificationError ? <p className="campus-empty">{t('classroom.emptyNotifications', language)}</p> : null}
            </div>
          ) : null}

          {activeTab === 'members' && canManage ? (
          <div className="classroom-section">
            <div className="classroom-section__heading">
              <h2>{t('classroom.tabs.members', language)}</h2>
              <span className="classroom-cr-note">{t('classroom.studentCount', language).replace('{count}', String(activeStudents.length))}</span>
            </div>
            <details className="classroom-student-add-dropdown">
              <summary>{t('classroom.addStudents', language)}</summary>
              <form className="classroom-form classroom-member-form" onSubmit={createStudentAccount}>
                <h3>{t('classroom.createStudentTitle', language)}</h3>
                <label className="campus-field"><span>{t('classroom.studentNameLabel', language)}</span>
                  <input autoComplete="name" maxLength={100} minLength={2} onChange={(event) => setNewStudentName(event.target.value)} required value={newStudentName} />
                </label>
                <label className="campus-field"><span>{t('classroom.studentEmailLabel', language)}</span>
                  <input autoComplete="email" onChange={(event) => setNewStudentEmail(event.target.value)} required type="email" value={newStudentEmail} />
                </label>
                <p className="classroom-help">{t('classroom.createStudentHelp', language)}</p>
                <Button disabled={saving} type="submit">{saving ? t('classroom.creatingStudent', language) : t('classroom.createStudent', language)}</Button>
              </form>
            {studentCredentials ? (
              <section className="classroom-student-credentials card" aria-labelledby="student-credentials-title" role="status">
                <div>
                  <h3 id="student-credentials-title">{t('classroom.studentCredentialsTitle', language)}</h3>
                  <p>{t('classroom.studentCredentialsHelp', language)}</p>
                </div>
                <dl>
                  <div><dt>{t('classroom.studentEmailLabel', language)}</dt><dd>{studentCredentials.email}</dd></div>
                  <div><dt>{t('classroom.temporaryPasswordLabel', language)}</dt><dd><code>{studentCredentials.password}</code></dd></div>
                </dl>
                <Button onClick={() => setStudentCredentials(null)} type="button" variant="outline">{t('classroom.dismissCredentials', language)}</Button>
              </section>
            ) : null}
              <form className="classroom-form classroom-member-form classroom-existing-student-form" onSubmit={addStudent}>
                <h3>{t('classroom.addExistingStudentTitle', language)}</h3>
                <label className="campus-field"><span>{t('classroom.studentEmailLabel', language)}</span>
                  <input autoComplete="email" onChange={(event) => setMemberEmail(event.target.value)} required type="email" value={memberEmail} />
                </label>
                <p className="classroom-help">{t('classroom.studentEmailHelp', language)}</p>
                <Button disabled={saving} type="submit">{saving ? t('classroom.addingStudent', language) : t('classroom.addStudent', language)}</Button>
              </form>
            </details>
            {activeStudents.length ? (
              <ul className="classroom-member-list">
                {activeStudents.map((member) => (
                  <li className="classroom-member card" key={member.membership_id}>
                    <div><strong>{member.display_name}</strong><span>{t(`classroom.roles.${member.role}`, language)}</span></div>
                    <Button disabled={saving} onClick={() => removeStudent(member.membership_id)} type="button" variant="outline">
                      {t('classroom.removeStudent', language)}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : <p className="campus-empty">{t('classroom.emptyStudents', language)}</p>}
          </div>
        ) : null}

        {activeTab === 'announcements' ? (
          <div className="classroom-section">
            <div className="classroom-section__heading">
              <h2>{t('classroom.tabs.announcements', language)}</h2>
              {canManage ? <span className="classroom-cr-note">{t('classroom.crPublishingOnly', language)}</span> : null}
            </div>
            {canManage ? (
              <form className="classroom-form" onSubmit={publishAnnouncement}>
                <h3>{t('classroom.newAnnouncement', language)}</h3>
                <label className="campus-field"><span>{t('classroom.titleLabel', language)}</span>
                  <input maxLength={180} minLength={2} onChange={(event) => setAnnouncementTitle(event.target.value)} required value={announcementTitle} />
                </label>
                <label className="campus-field"><span>{t('classroom.bodyLabel', language)}</span>
                  <textarea maxLength={12000} minLength={2} onChange={(event) => setAnnouncementBody(event.target.value)} required rows={5} value={announcementBody} />
                </label>
                <Button disabled={saving} type="submit">{saving ? t('classroom.publishing', language) : t('classroom.publishAnnouncement', language)}</Button>
              </form>
            ) : null}
            {announcements.length ? announcements.map((announcement) => (
              <article
                className={`classroom-post card${selectedAnnouncementId === announcement.id ? ' classroom-post--focused' : ''}`}
                id={`class-announcement-${announcement.id}`}
                key={announcement.id}
              >
                <div className="classroom-item-header">
                  <h3>{announcement.title}</h3>
                  {canManage ? <Button className="classroom-delete-button" disabled={saving} onClick={() => deleteAnnouncement(announcement.id)} type="button" variant="outline">{t('classroom.deleteContent', language)}</Button> : null}
                </div>
                <time dateTime={announcement.created_at}>{new Date(announcement.created_at).toLocaleString()}</time>
                <p>{announcement.body}</p>
              </article>
            )) : <p className="campus-empty">{t('classroom.emptyAnnouncements', language)}</p>}
          </div>
        ) : null}

        {activeTab === 'resources' ? (
          <div className="classroom-section">
            <div className="classroom-section__heading">
              <h2>{t('classroom.tabs.resources', language)}</h2>
              {canManage ? <span className="classroom-cr-note">{t('classroom.crPublishingOnly', language)}</span> : null}
            </div>
            {canManage ? (
              <form className="classroom-form" onSubmit={shareResource}>
                <h3>{t('classroom.shareDocumentTitle', language)}</h3>
                <label className="campus-field"><span>{t('classroom.resourceTitleLabel', language)}</span>
                  <input maxLength={180} minLength={2} onChange={(event) => setResourceTitle(event.target.value)} required value={resourceTitle} />
                </label>
                <label className="campus-field"><span>{t('classroom.resourceLinkLabel', language)}</span>
                  <input
                    autoComplete="url"
                    maxLength={2048}
                    onChange={(event) => setResourceUrl(event.target.value)}
                    placeholder="https://drive.google.com/..."
                    required
                    type="url"
                    value={resourceUrl}
                  />
                </label>
                <p className="classroom-help">{t('classroom.resourceLinkHelp', language)}</p>
                <Button disabled={saving} type="submit">{saving ? t('classroom.savingResourceLink', language) : t('classroom.shareResourceLink', language)}</Button>
              </form>
            ) : null}
            {resources.length ? (
              <ul className="classroom-resource-list">
                {resources.map((resource) => (
                  <li className="classroom-resource card" key={resource.id}>
                    <div><strong>{resource.title}</strong><span>{resource.resource_url ? new URL(resource.resource_url).hostname : `${resource.file_name} · ${(resource.byte_size / 1024 / 1024).toFixed(1)} MB`}</span></div>
                    <div className="classroom-resource__actions">
                      <Button onClick={() => openResource(resource)} type="button" variant="outline">{t(resource.resource_url ? 'classroom.openResourceLink' : 'classroom.openDocument', language)}</Button>
                      {canManage ? <Button className="classroom-delete-button" disabled={saving} onClick={() => deleteResource(resource)} type="button" variant="outline">{t('classroom.deleteContent', language)}</Button> : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="campus-empty">{t('classroom.emptyResources', language)}</p>}
          </div>
        ) : null}

        {activeTab === 'events' ? (
          <div className="classroom-section">
            <div className="classroom-section__heading">
              <h2>{t('classroom.tabs.events', language)}</h2>
              {canManage ? <span className="classroom-cr-note">{t('classroom.crPublishingOnly', language)}</span> : null}
            </div>
            {canManage ? (
              <form className="classroom-form classroom-form--grid" onSubmit={createEvent}>
                <h3>{t('classroom.addEventTitle', language)}</h3>
                <label className="campus-field"><span>{t('classroom.eventTitleLabel', language)}</span>
                  <input maxLength={180} minLength={2} onChange={(event) => setEventTitle(event.target.value)} required value={eventTitle} />
                </label>
                <label className="campus-field"><span>{t('classroom.eventStartLabel', language)}</span>
                  <input onChange={(event) => setEventStart(event.target.value)} required type="datetime-local" value={eventStart} />
                </label>
                <label className="campus-field"><span>{t('classroom.eventEndLabel', language)}</span>
                  <input onChange={(event) => setEventEnd(event.target.value)} type="datetime-local" value={eventEnd} />
                </label>
                <label className="campus-field"><span>{t('classroom.eventLocationLabel', language)}</span>
                  <input maxLength={240} onChange={(event) => setEventLocation(event.target.value)} value={eventLocation} />
                </label>
                <label className="campus-field classroom-form__wide"><span>{t('classroom.eventDescriptionLabel', language)}</span>
                  <textarea maxLength={8000} onChange={(event) => setEventDescription(event.target.value)} rows={3} value={eventDescription} />
                </label>
                <Button disabled={saving} type="submit">{saving ? t('classroom.publishing', language) : t('classroom.addEvent', language)}</Button>
              </form>
            ) : null}
            {events.length ? events.map((classEvent) => (
              <article className="classroom-event card" key={classEvent.id}>
                <div className="classroom-item-header">
                  <h3>{classEvent.title}</h3>
                  {canManage ? <Button className="classroom-delete-button" disabled={saving} onClick={() => deleteEvent(classEvent.id)} type="button" variant="outline">{t('classroom.deleteContent', language)}</Button> : null}
                </div>
                <time dateTime={classEvent.starts_at}>{new Date(classEvent.starts_at).toLocaleString()}</time>
                {classEvent.ends_at ? <p>{t('classroom.eventUntil', language)} {new Date(classEvent.ends_at).toLocaleString()}</p> : null}
                {classEvent.location ? <p><strong>{classEvent.location}</strong></p> : null}
                {classEvent.description ? <p>{classEvent.description}</p> : null}
              </article>
            )) : <p className="campus-empty">{t('classroom.emptyEvents', language)}</p>}
          </div>
        ) : null}

        {activeTab === 'threads' ? (
          <div className="classroom-section">
            <div className="classroom-section__heading">
              <h2>{t('classroom.tabs.threads', language)}</h2>
              {canManage ? <span className="classroom-cr-note">{t('classroom.crStartsThreads', language)}</span> : null}
            </div>
            {canManage ? (
              <form className="classroom-form classroom-form--grid" onSubmit={createThread}>
                <h3>{t('classroom.newThreadTitle', language)}</h3>
                <label className="campus-field"><span>{t('classroom.subjectLabel', language)}</span>
                  <input maxLength={120} minLength={2} onChange={(event) => setThreadSubject(event.target.value)} required value={threadSubject} />
                </label>
                <label className="campus-field"><span>{t('classroom.threadTitleLabel', language)}</span>
                  <input maxLength={180} minLength={2} onChange={(event) => setThreadTitle(event.target.value)} required value={threadTitle} />
                </label>
                <Button disabled={saving} type="submit">{t('classroom.createThread', language)}</Button>
              </form>
            ) : null}
            <div className="classroom-thread-layout">
              <ul className="classroom-thread-list">
                {threads.map((thread) => (
                  <li key={thread.id}>
                    <button
                      aria-pressed={selectedThreadId === thread.id}
                      className={selectedThreadId === thread.id ? 'classroom-thread-link classroom-thread-link--active' : 'classroom-thread-link'}
                      onClick={() => setSelectedThreadId(thread.id)}
                      type="button"
                    >
                      <span>{thread.subject}</span><strong>{thread.title}</strong>
                      {thread.is_closed ? <small>{t('classroom.threadClosedLabel', language)}</small> : null}
                    </button>
                  </li>
                ))}
              </ul>
              {selectedThread ? (
                <section className="classroom-thread card" aria-label={selectedThread.title}>
                  <div className="classroom-section__heading">
                    <div><p className="eyebrow">{selectedThread.subject}</p><h3>{selectedThread.title}</h3></div>
                    {canManage ? (
                      <div className="classroom-content-actions">
                        {!selectedThread.is_closed ? <Button disabled={saving} onClick={() => closeThread(selectedThread.id)} type="button" variant="outline">{t('classroom.closeThread', language)}</Button> : null}
                        <Button className="classroom-delete-button" disabled={saving} onClick={() => deleteThread(selectedThread.id)} type="button" variant="outline">{t('classroom.deleteContent', language)}</Button>
                      </div>
                    ) : null}
                  </div>
                  <div className="classroom-replies">
                    {threadPosts.length ? threadPosts.map((post) => (
                      <article className="classroom-reply" key={post.id}>
                        <time dateTime={post.created_at}>{new Date(post.created_at).toLocaleString()}</time>
                        <p>{post.body}</p>
                      </article>
                    )) : <p className="campus-empty">{t('classroom.emptyReplies', language)}</p>}
                  </div>
                  {!selectedThread.is_closed ? (
                    <form className="classroom-form" onSubmit={replyToThread}>
                      <label className="campus-field"><span>{t('classroom.replyLabel', language)}</span>
                        <textarea maxLength={8000} minLength={1} onChange={(event) => setReplyBody(event.target.value)} required rows={3} value={replyBody} />
                      </label>
                      <Button disabled={saving} type="submit">{t('classroom.postReply', language)}</Button>
                    </form>
                  ) : null}
                </section>
              ) : <p className="campus-empty">{t('classroom.emptyThreads', language)}</p>}
            </div>
          </div>
        ) : null}
        </section>
      </div>
      <ConfirmDialog
        cancelLabel={t('dialog.cancel', language)}
        confirmLabel={pendingConfirmation?.confirmLabel ?? t('dialog.confirm', language)}
        message={pendingConfirmation?.message ?? ''}
        onCancel={() => setPendingConfirmation(null)}
        onConfirm={confirmPendingAction}
        open={Boolean(pendingConfirmation)}
        title={t('classroom.confirmActionTitle', language)}
      />
    </div>
  )
}
