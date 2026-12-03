# Class Representative (CR) Testing Prep

A practical checklist for testing class management and classroom workflows as a
Class Representative. In this app, CR means **Class Representative**. CRs manage
their active class; missing-campus requests are handled separately by a Website
Admin.

## Before you start

- Use a dedicated **sandbox CR account** with an active CR membership in the
  test class. Being a regular class member is not enough to manage the class.
- Have the correct test campus and class ready, plus a separate student sandbox
  account that can request to join or use an invite.
- Use separate browser profiles for CR and student sessions, or sign out fully
  before switching roles. As a solo tester, run the student action first, then
  switch to CR to review it, then return to the student account to verify.
- Confirm the test environment has the campus/classroom migrations applied and
  the class is active. If testing notifications, verify the relevant Supabase
  configuration separately.
- Do not use real student data, production accounts, or production class content
  for destructive tests.

## CR checklist

### 1. Confirm CR access

- [ ] Sign in to the CR sandbox account.
- [ ] Open **Profile → Campus**, select the test campus, and open the class
  management area for the assigned class.
- [ ] Confirm the CR sees management options for that class only.

**Expected:** A CR with an active membership can manage their class. A student
account should not see these controls. Website Admin access is a separate role.

### 2. Review a student join request

- [ ] In the student browser profile, request to join the test class.
- [ ] Switch to the CR account and refresh the class management view.
- [ ] Confirm the pending student appears in the request list.
- [ ] Approve the test request, then refresh and confirm it is no longer pending.
- [ ] Return to the student profile and confirm the student can now open the
  class.
- [ ] If testing rejection too, create a second disposable request, reject it,
  and verify that it does not grant class access.

### 3. Check class management

- [ ] Update a harmless test detail (such as a section label or description),
  save it, refresh, and confirm it persisted.
- [ ] Create a student invite if this feature is in scope; copy and redeem it
  using the student sandbox account.
- [ ] If testing CR invites or roster changes, use only accounts prepared for
  this test and confirm each role/status is correct afterward.
- [ ] If creating a student account is in scope, treat the displayed temporary
  password as a secret: it is shown once. Do not put it in screenshots, chat, or
  this document. Have the test user change it after first sign-in.

### 4. Test classroom content

Use clearly labeled disposable content, for example `TEST - ...`:

- [ ] Publish a short test announcement.
- [ ] Add a test event with a future date and clear test location/details.
- [ ] Create a subject thread and post a test message.
- [ ] Share a document only through an HTTPS link from Google Drive, MediaFire,
  or MEGA; check that sharing permissions permit the student test account to
  open it.
- [ ] Switch to the student account and verify content, replies, and classroom
  notifications are visible as expected.
- [ ] If testing deletion, delete only the disposable content created for this
  run and confirm the app's confirmation flow.

### 5. Verify boundaries

- [ ] Confirm the CR cannot manage a class they are not assigned to.
- [ ] Confirm student-facing actions still work after returning to the student
  account.
- [ ] Do not assume CR access includes Website Admin actions. Campus requests
  from students are reviewed by a Website Admin at `/campus/review`.

## Solo tester run order

1. Start with the student sandbox account and submit a class join request.
2. Switch to the CR sandbox account and approve or reject the request.
3. Return to the student account to verify the resulting access.
4. Continue with class updates and classroom content; verify them as the
   student in the separate browser profile.
5. Record results, then remove only authorized disposable test content.

## Record results

- Environment/build:
- Date and device/browser:
- Test class label (do not include private identifiers):
- CR access confirmed:
- Student join/invite flow:
- Content and notifications:
- Steps passed/failed and expected result:
- Screenshots/console details (redacted):
- Cleanup completed:

## Safety and cleanup

- Use fake names and test accounts; never test with a real class roster.
- Never share passwords, one-time credentials, invite codes, tokens, or private
  student information in screenshots or notes.
- Keep external document links limited to test files and verify their access
  settings before sharing.
- Remove only test content you created and are authorized to delete; leave
  shared or existing class data untouched.
- Sign out of the CR and student sandbox accounts when finished.
