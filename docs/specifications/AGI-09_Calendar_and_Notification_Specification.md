# AGI-09 — Calendar and Notification Specification

Version 1.0 | 30 November 2026 | Internal — Founder review

## Purpose and scope

Turn source-backed dates and internal milestones into reliable calendar intelligence and timely notifications. Implements AGI-02 CAL-01–03, NOT-01–02 and APP-02; uses AGI-03 deadline taxonomy, AGI-05 §10 and AGI-06/08 event changes. All events remain attributable to a cycle, application or task. Date uncertainty must never be hidden to make scheduling easier.

| Requirement | Approved baseline |
| --- | --- |
| Views | Weekly, monthly, yearly; Gregorian and Ethiopian calendars; responsive and English labels. |
| Event types | Application opening/deadline, interview, pitch, result announcement, program start/end, internal preparation and other milestones. |
| Timezones | Preserve organizer's original timezone/date; display Africa/Addis_Ababa equivalent when resolvable. |
| Reminders | 60, 30, 14, 7, 3 and 1 day before deadline; customizable preferences. |
| Delivery | Website notifications, email and Telegram notification-only bot. |
| Changes | New opportunity, deadline changes/cancellation, eligibility changes and weekly summaries. |
| Forecasting | Historical recurring cycles may suggest dates; always predicted, never official. |
| Exclusions | No interactive Telegram commands, search, AI chat or source submission; no Google Calendar integration in MVP. |

## Operating principle

A calendar event is a versioned fact or internal plan, not a substitute for the source record. Notification schedules are derived from current event revisions and recipient preferences. Calendar remains available if external channels or AI fail. In-app notifications are canonical inbox; external messages link back to the private website, not raw confidential evidence.

## Contents

2 Date model and conversion · 3 Calendar UX and urgency · 4 Scheduling rules · 5 Delivery and enrollment · 6 Revision, forecast and operations · 7 Interfaces, tests and gates

# 2. Date model and conversion contract

| Precision | Storage / display behavior |
| --- | --- |
| exact_timestamp | Original text, calendar and source IANA zone or explicit offset; normalized UTC start_at; show both source and Addis time. |
| date_only | Store Gregorian-equivalent local_date and original text/calendar; source zone if known; no invented official cutoff hour. |
| month_only | Preserve original month/year and precision; show in month/year views as uncertain range, not exact day. |
| unknown | Show in undated panel; no deadline reminder. |
| rolling | Mark rolling blue; no fabricated closing date; optional watch reminder only if founder sets internal event. |

Use tested IANA timezone library and tested Ethiopian↔Gregorian calendar converter; canonical exact instants UTC, date-only values calendar dates not UTC midnight. Ethiopian calendar has 13 months (12 × 30 days and Pagume 5/6); conversion must handle leap years, year/month boundaries and bidirectional roundtrip. Use calendar library, not fixed offsets or approximate year subtraction. English month labels consistently transliterated; distinguish Ethiopian calendar display from traditional Ethiopian clock conventions (use standard 24h local time, labeled EAT). Exact timestamps with explicit source offset preserve it; ambiguous DST hour or missing zone stays unresolved until clarified, unless source provides authoritative offset. Never assume UTC for unknown zone. If exact time exists but zone unknown, display original unresolved time and do not store fake UTC. For date-only in differing calendar, convert civil date; no timezone shift of date-only values. Month-only range computed in original calendar, not approximate Gregorian month.

## Data linkage

calendar_event (AGI-05) holds parent IDs, event_type, original_date_text, original_calendar/timezone, precision, certainty, start_at/end_at/local_date, revision, cancelled_at and evidence_id. Proposed schema extension: retain end precision/date for date-only intervals and original month/year payload, zone-resolution status and event revision snapshot; AGI-05 must be updated before migration. Application or task deadlines are internally authored and distinct from organizer deadline; event_type internal_preparation with linked parent and audit. For program duration show start/end and span if known; do not infer missing end from vague duration. Reject end before start at comparable precision.

# 3. Calendar interface and urgency

| Deadline state | Indicator / rule |
| --- | --- |
| Expired | Gray; known cutoff has passed |
| Critical | Red critical; 0–24 hours inclusive until cutoff |
| Urgent | Red; >24h to 7 days |
| Near | Orange; >7 to 14 days |
| Approaching | Yellow; >14 to 30 days |
| Upcoming | Green; >30 days |
| Rolling / unknown | Blue / neutral, no countdown |
| Predicted | Purple; prediction label, not official countdown |

Thresholds are exact elapsed duration for exact timestamps; date-only use labeled civil-day approximation, never “24 hours left” unless time known. If source zone known, date-only remains possibly open through that source civil date; after it ends display date passed (cutoff unspecified). If zone unknown, use Addis date only as a display heuristic and mark timezone unknown; do not assert actual closure. Confirmed organizer closure/cancellation overrides countdown. Unconfirmed/conflicting event gets warning badge and review state. Status text/icons accompany colors; accessible contrast in light/dark.

## Interaction contract

Week: day columns with all-day lane for date-only; exact timed events shown in selected zone, overflow expandable. Month: civil-date grid, multiple event chips with overflow; Ethiopian month grid includes Pagume and correct weekday alignment. Year: 12 Gregorian or 13 Ethiopian months, counts and heat indicators; drill into selected week/month. Show multi-day program spans without double-counting same event. Filter by event type, category, eligibility, fit band, certainty, application owner, availability and internal vs official; persist account preferences. Toggle Gregorian/Ethiopian and display original source date in detail. Calendar and library deep link to cycle/application/evidence. Undated/rolling panel, predicted opt-in filter, loading/empty/stale/error states; on mobile use compact grid and selected-day detail. Internal event create/edit/delete requires owner or shared founder access and expected revision. Organizer date corrections follow AGI-06 claim resolution, not direct silent calendar edit.

# 4. Reminder scheduling and deduplication

For exact deadline D, default offsets {60,30,14,7,3,1} days: proposed schedule_at = D minus offset × 24h (UTC duration); show scheduled time in Addis zone. For date-only, proposed conservative schedule at 09:00 Addis time on Gregorian-equivalent date minus offset plus clear “time unspecified” message; this is a reminder policy, not official cutoff. When source timezone known and its date begins earlier than Addis, ensure last reminder remains before earliest plausible source-day start; for unresolved zone use conservative civil-date offsets and no exact countdown. Month-only, predicted and rolling dates do not generate standard deadline reminders; opted-in forecast alert separately labeled. Unconfirmed/conflicting dates trigger review alert rather than authoritative reminder; explicit founder internal reminder allowed. Internal preparation/task deadlines may have custom offsets; defaults proposed same set for application deadlines, 7/1 for internal milestones.

| Situation | Proposed behavior |
| --- | --- |
| Event created/revised | Generate future reminders per enabled recipient/channel/offset. Skip elapsed offsets; one catch-up alert if within 7 days and no equivalent recent alert. |
| Recipient changes | Verify destination, reschedule future items, cancel disabled ones; no retroactive flood. |
| Preference change | Recompute unsent schedules; dedup by logical event/revision/account/channel/kind/offset. |
| Eligibility change | Notify subscribed founders once per material status transition; no AI-only spam. |
| Weekly summary | Proposed Monday 09:00 Addis: new records, deadlines next 30 days, verification and fit changes, with counts/links. |
| Quiet hours | Optional account setting for noncritical digests; do not delay final reminder past cutoff. |

Use notification_schedule as durable outbox and unique dedup_key; create/cancel within same transaction as event revision or via transactional event outbox. Claim schedule with lease and recheck event revision, cancellation, preferences, recipient active/verified and authorization before delivery. In-app insert unique by schedule ID; one logical notification per key. New revision can legitimately generate new reminders; sent history retained. Exact-once external delivery cannot be guaranteed when provider timeout is ambiguous; use provider idempotency where supported and bounded retry with ambiguity logged.

# 5. Channel delivery and account enrollment

| Channel | Delivery contract |
| --- | --- |
| Website | Recipient-only notification row with title, safe body, cycle/application deep link, read/unread and mark-all-read. Persistent history. |
| Email | Verified account email or verified alternate destination; minimal plaintext/HTML template with sanitized content, private link; no attachment or sensitive terms by default. |
| Telegram | Private chat only; verify destination belongs to invited founder via one-time short-lived binding proof initiated on website. Bot sends alerts and summaries only; no ongoing interactive features. |

Telegram enrollment is a necessary one-time authentication handshake, not interactive product functionality: founder starts bot privately, website issues expiring single-use nonce tied to account; restricted enrollment handler validates nonce/chat ID and confirms binding, rejects groups and replay; once enrolled ignores other commands. Alternative manual verified binding allowed if approved. Never accept arbitrary chat ID without verification. Bot token server-side, no token in URL logs; webhook if used validates secret and rate limits. Disconnect invalidates channel and cancels pending deliveries; revoked account receives nothing further. Email change re-verifies; bounce/permanent failures disable destination pending correction. In-app is always available for active accounts.

## Message and delivery rules

Template includes opportunity display name (if external privacy setting allows), event type, original cutoff text/zone, Addis equivalent or uncertainty, status, and private URL. For external channels default minimal data; no private notes, founder details, application documents or financial profile. Example synthetic: “Deadline reminder: Example Program. Due 20 Dec 2026 (time unspecified). Review official source and your application in AGI.” No claim of guaranteed funding.

Record delivery_attempt with attempt number, timestamp, provider reference, error code and next retry. Proposed retry 1, 5, 30, 120 minutes with jitter, honor provider rate limit, stop when event obsolete or retry would arrive after deadline (log missed). Provider accepted is not confirmed read/delivered. Temporary failure retains in-app record; permanent invalid recipient surfaces setup warning. No provider selected; free-tier sending limits and sender-domain verification require test before MVP.

# 6. Changes, predictions and operational recovery

| Trigger | Revision / schedule behavior |
| --- | --- |
| Official extension/earlier deadline | Append revision, cancel stale pending schedules, generate new future offsets, send one explicit changed-date alert with old/new values. |
| Official cancellation | Cancel pending applicable schedules, notify once, preserve event and prior history; do not automatically withdraw application. |
| Source conflict | Mark conflicting, pause authoritative reminders for affected deadline, issue investigation alert. Preserve prior confirmed date as historical, not current certainty. |
| Source temporarily inaccessible | Mark stale/verification warning, preserve last known deadline; reminders include caveat unless conflicting/withdrawn. |
| Recurring program | Forecast only from prior documented cohorts; no overwrite of actual new cycle. |
| Downtime | Scan due schedules on restart, suppress obsolete reminders, issue at most one labeled late/catch-up alert per still-relevant event/channel. |

Historical forecasting proposed: require at least two comparable historical cycles with known dates; calculate candidate next month/date window from prior intervals, explicitly state method, sample count and variability. If pattern unstable or insufficient, show recurrence history but no predicted date. Preserve prediction timestamp, evidence and confidence description; not an official deadline, not actionable open status. When new official cohort appears, link/supersede forecast and remove stale predictions from default calendar; retain history. Forecast data model needs explicit forecast/evidence link and supersession metadata (AGI-05 extension). No automatic annual date copy without evidence.

## Monitoring and operational targets

Proposed scheduler poll every 5 minutes, job lease 2 minutes with heartbeat, p95 in-app enqueue within 10 minutes of due time under normal operation; external providers separate. Track queue lag, oldest due, retries, permanent failures, channel setup, stale schedule count, invalid timezone and missed reminders. Use catch-up after cold start, job outage or deployment. Weekly source monitoring cannot guarantee discovery of a same-day extension; show checked date and manual refresh. Free-tier scheduler reliability and external rate limits must be validated; target 24/7 is not SLA.

# 7. Interfaces, fixtures and release conditions

Proposed APIs: GET /calendar?from=&to=&calendar=&filters= returns authorized normalized events plus original/precision metadata; range input converted server-side from selected calendar. POST/PATCH /internal-events with revision and parent ID; GET /notifications and mark-read actions scoped to account; PUT /notification-preferences validates offsets, channels and timezones; POST /telegram/enroll and disconnect; internal scheduler endpoints service-authenticated only. Calendar range bounds and cursor pagination prevent excessive queries. Audit edits, binding and preference changes; redact destination tokens.

| Test ID / trace | Acceptance fixture |
| --- | --- |
| CN-01 / CAL-01 | Gregorian↔Ethiopian roundtrip incl Pagume leap/nonleap; week/month/year correct, program span. |
| CN-02 / CAL-02 | UTC 18:00 → Addis 21:00 same date; DST ambiguous source time unresolved; date-only no fake hour. |
| CN-03 / CAL-03 | Exact 24h, 7d, 14d, 30d and past boundaries; rolling/predicted/unannounced distinct; filters work. |
| CN-04 / NOT-01 | Six offsets, per-channel prefs, duplicate scheduler runs one logical reminder; provider ambiguity logged. |
| CN-05 / NOT-02 | Extension and cancellation invalidate queued schedules; conflict pauses affected reminders; catch-up bounded. |
| CN-06 / AUTH-03,04 | Cross-account read denied, revoked account blocked, bot group/replay rejected; private content absent externally. |
| CN-07 / APP-02 | Internal deadline distinct, task completion cancels reminders, official date unchanged. |
| CN-08 / NFR-04,05 | Provider outage, cold start, rate limit and restart; website remains usable; queue health visible. |

Release requires verified conversion library fixtures, actual email and Telegram enrollment/delivery tests for all three accounts, scheduler downtime and revision race tests, privacy inspection and free-tier measurements. Proposed timing defaults, forecast method, schema extensions, operational targets and enrollment mechanism await technical review. No live notification or calendar implementation was tested in preparing this specification.
