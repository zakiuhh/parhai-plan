# Student Testing Prep

A focused checklist for testing Parhai Plan as a student. The goal is to verify
what a student can do and confirm that the student experience works before a
demo or test session.

## Before you start

- Use a **dedicated sandbox student account**. Do not use a personal account or
  real student records.
- Confirm the account can sign in and finish onboarding. If email verification
  is enabled, make sure you can access the test inbox.
- Have a test campus and class ready. For the class flow, arrange either a valid
  student invite code or a separate CR account that can approve a join request.
- As a solo tester, keep the student and CR accounts in separate browser
  profiles (or sign out fully when switching). This prevents testing the wrong
  role by accident.
- Use a staging/development environment when possible. Avoid destructive actions
  or creating test data in production unless you have permission to do so.

## Student checklist

### 1. Sign in and profile

- [ ] Sign in with the student sandbox account.
- [ ] Complete onboarding if prompted.
- [ ] Open **Profile → Campus** and select the prepared campus.
- [ ] Refresh the page and confirm the campus selection remains saved.

**Expected:** The student sees their own profile and campus settings; no CR or
Website Admin controls appear.

### 2. Join a class

Use one path, then try the other if you have time:

- [ ] **Invite path:** enter a valid student invite code in the campus class
  area and submit it.
- [ ] **Request path:** request to join the test class, then switch to the CR
  account and approve the request. Return to the student account and refresh.
- [ ] Confirm the class appears and opens after membership is active.
- [ ] If available, submit a second request or use an invalid invite to check
  that the app gives a clear error and does not create an unexpected membership.

**Expected:** A pending request does not grant classroom access. An approved
request or valid invite grants access to the intended class.

### 3. Use the classroom

- [ ] Read a test announcement and check its date/details.
- [ ] Open a test class event and confirm its information is readable.
- [ ] Open a shared document link, if one is available. Use only test material.
- [ ] Open a subject thread, read its replies, and post a short test reply if
  that is part of the planned test.
- [ ] Check classroom notifications for the test activity.

**Expected:** The student can read class content and use member features, but
cannot see class-management controls.

### 4. Check the study planner

- [ ] Check **Home**, **Plan**, and **Calendar** for expected test data.
- [ ] If using disposable planner data, adjust a study block or setting and
  confirm the change appears where expected.
- [ ] Check **Report** after logging a test focus session, if timer/report
  behavior is in scope.

## Solo tester run order

1. Start in the student browser profile and submit a class join request.
2. Sign out or switch browser profiles; sign in to the CR account and approve it.
3. Return to the student profile, refresh, and verify class access and content.
4. Record what happened before cleaning up any test content.

The missing-campus request flow is separate: students submit it from campus
settings, but **Website Admins** review it at `/campus/review`. It is not a CR
approval task.

## Record results

- Environment/build:
- Date and device/browser:
- Test account label (never record its password):
- Steps passed:
- Steps failed and what you expected:
- Screenshot/console details (remove emails, tokens, and personal information):
- Cleanup completed:

## Safety and cleanup

- Use fake names, test email addresses, and disposable class content.
- Never include passwords, temporary credentials, invite codes, access tokens,
  or private student information in screenshots or shared notes.
- Delete only test posts/events/threads you created and are authorized to remove.
- Sign out of the sandbox account when finished.
