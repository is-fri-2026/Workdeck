# Project Proposal

Workdeck is a multi-company platform that lets service companies assign, schedule, and supervise the work of their field technicians. A typical customer installs and services air conditioners, and a manager runs a team of technicians. The full requirements are in [`PRD.md`](PRD.md).

## Problem

A small service company usually runs its field work through phone calls, messages, and spreadsheets:

- **The manager** does not know which technician is free, whether a job was accepted, or when it was finished.
- **Technicians** get job details scattered across calls and chats. Work time, photos, and the client's signature are recorded on paper or not at all.
- **The company** has no reliable record of who did what, or how long a job took.

Workdeck gives the manager one web app to create, assign, and follow every work order. Technicians get one Android app to accept the job, do the work, and record it on site. Each company's data is fully separated from every other company's.

## Users and roles

| Role | Description | What they can do |
| --- | --- | --- |
| System administrator | Runs the platform. Belongs to no company. Uses the web app. | Create companies and their managers, edit companies, reset a manager's password, deactivate managers, read the activity log |
| Manager | Runs one company's technicians. Uses the web app. | Add and manage technicians. Create, assign, edit, and cancel work orders. Draft orders with AI. Schedule orders on the calendar. See the dashboard and every order of the company. |
| Technician | Does the field work. Belongs to one company. Uses the Android app. | See their own orders, accept or decline them, start and finish work, take breaks, tick the checklist, add photos, a comment, and the client's signature. See their own calendar and statistics. |

A user can never see another company's data. A technician sees only the orders assigned to them.

## User stories

Format: *As a <role>, I want <goal>, so that <benefit>.*
Priority: **M**ust, **S**hould, **C**ould, **W**on't.

The midterm is in week 8. **Must** is the core loop: a manager creates and assigns an order on the web, and the technician carries it out on the phone. Everything around that loop is **Should** or **Could**. The IDs in brackets point to the requirements in [`PRD.md`](PRD.md).

| # | Story | Priority | Milestone | Issue | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | As a system administrator, I want to create a company with its first managers, so that a new company can start using Workdeck. (ADM-1 to ADM-4) | M | midterm | to create | Done (web) |
| 2 | As any user, I want to sign in and replace my temporary password at first login, so that only I know my password. (AC-3) | M | midterm | to create | Done (web and mobile) |
| 3 | As a manager, I want to add technicians and see my team with their availability, so that I know who can take a job. (MGR-12, MGR-13) | M | midterm | to create | Done (web) |
| 4 | As a manager, I want to create a work order and assign one or more technicians, so that they get the job on their phone. (MGR-4, MGR-7) | M | midterm | to create | Done (web) |
| 5 | As a manager, I want to list, search, open, edit, and cancel work orders, so that I can supervise all of my company's work. (MGR-5, MGR-6, MGR-8, MGR-9) | M | midterm | to create | Done (web) |
| 6 | As a manager, I want a dashboard with urgent, active, and completed orders and the average completion time, so that I see the day at a glance. (MGR-1, MGR-2) | M | midterm | to create | Done (web) |
| 7 | As a manager, I want to describe a job in plain English and get a proposed order with a free technician, so that I create orders faster. (MGR-19) | M | midterm | to create | Done (web) |
| 8 | As a technician, I want to see my assigned orders and accept them or decline with a reason, so that the manager knows whether I can do the job. (TEC-1 to TEC-3, TEC-17, TEC-18) | M | midterm | to create | Done (mobile), in QA |
| 9 | As a technician, I want to start and finish my work, take breaks, tick the checklist, and add photos, a comment, and the client's signature, so that the job is recorded on site. (TEC-5, TEC-7 to TEC-12, TEC-19) | M | midterm | to create | Done (mobile), in QA |
| 10 | As a technician, I want a weekly calendar and my own statistics, so that I can plan my week and see my work. (TEC-4, TEC-13) | M | midterm | to create | Done (mobile) |
| 11 | As a technician, I want to see a message when I am offline, so that I know why the app does not load. (TEC-15) | M | midterm | to create | Done (mobile) |
| 12 | As any user, I want to change my email and password in my profile, so that I can keep my account up to date. (ADM-6, MGR-18, TEC-14) | M | midterm | to create | Done on mobile, to do on web |
| 13 | As a manager, I want to approve or reject a technician's decline request, so that an order never stays stuck in `Waiting`. (MGR-10) | M | midterm | to create | To do |
| 14 | As a manager, I want to finish work on a technician's behalf, so that an order can be completed when a technician forgets to press Finish. (MGR-11) | M | midterm | to create | To do |
| 15 | As a technician, I want push notifications and an in-app list when an order is assigned, changed, or cancelled, so that I do not miss a change. (TEC-16) | S | final | to create | In progress (mobile) |
| 16 | As a manager, I want a live notification center, so that I see decline requests without reloading the page. (MGR-17) | S | final | to create | To do. Live order updates on the manager pages are done. |
| 17 | As a manager, I want a calendar of all technicians by day, week, and month, where I can drag orders to assign and reschedule them, so that I can plan the team's work in one place. (MGR-14 to MGR-16) | S | midterm | to create | Done (web) |
| 18 | As a manager, I want to see each technician's scheduled hours and number of orders, so that I can balance the work. (MGR-3) | S | midterm | to create | Done (web), in the calendar's technician column |
| 19 | As a system administrator, I want to permanently delete a company after typing its name, so that a company that leaves is removed. (ADM-5) | C | final | to create | To do |
| 20 | As a technician, I want an in-app map with the route to the client, so that I see where I am going before I drive. (TEC-6) | C | final | to create | To do. The Google Maps button already works. |

**Won't** in this version: iOS and app stores, offline mode, email of any kind, billing, a client registry, PDF service reports, and AI that writes data on its own (PRD section 3).

Stories marked "Done (web)" are merged into `main`. The mobile stories are finished on the `feat/mobile-*` branches and are waiting to merge. Stories 17 and 18 were planned as **Should** but were finished before the midterm.

### Acceptance criteria (example for story 4)

- **Given** a manager is signed in and the company has two active technicians,
- **When** the manager creates an order and assigns both technicians,
- **Then** the order appears on both phones with status `Waiting`, and moves to `Scheduled` only after both have accepted (PRD AC-4).

### Acceptance criteria (company isolation, all stories)

- **Given** two companies, A and B, each with a manager,
- **When** the manager of company A asks the API for work orders, including with a hand-made request that uses their own token,
- **Then** only company A's orders are returned, and any call to change an order of company B fails with `not_authorized` or `order_not_found` (PRD AC-1).

## Mobile app use case

Technicians spend the day at clients' homes and businesses, not at a desk. The phone is the only device they carry, and the job needs what a phone has:

- **Camera:** up to 3 photos of the work, per order.
- **Touchscreen:** the client signs on the screen, with their name.
- **Clock:** Start, Break, and Finish buttons that record personal work time as it happens.
- **Phone and maps:** tap the contact number to call the client, and open the route in Google Maps.
- **Notifications:** a push notification when an order is assigned, changed, or cancelled (planned).

The app is for Android only and is installed as an APK from a link.

## AI features

- **LLM feature:** the manager types a free-text description of a job. The model turns it into work order fields: job title, client, address, contact number, category, priority, date, time, duration, and checklist. It never invents a name, address, or phone number. A missing detail stays empty and is marked.
- **Agent task:** *"Draft a work order from my description, pick a free technician with the right skills, and save it after I confirm."*
  - The agent lists the technicians, checks who is free at the requested time, looks for free slots in the next 5 working days if needed, and proposes technicians with a short reason each.
  - It only reads, through the API with the manager's own token. The order is saved only when the manager clicks **Create order**.
  - Gemini, through the Vercel AI SDK. See [`decisions/0001-stack.md`](decisions/0001-stack.md) for how it uses the API.

## Plan

| Milestone | Stories / features |
| --- | --- |
| Midterm (week 8) | Stories 1 to 14 (all **Must**), plus 17 and 18, which were delivered early. Merge the mobile branches into `main`. Web app on Vercel and an Android APK from EAS. `docs/api/openapi.yaml` and this proposal. |
| Final (week 12) | Stories 15 and 16 (**Should**), then 19 and 20 (**Could**) if time allows. The remaining course documents, including the agent's design and guardrails. |

## Risks

| Risk | Impact | Response |
| --- | --- | --- |
| Two people, two apps, and a shared backend | Work slips past the midterm | Midterm scope is the core loop only. The map, push notifications, and the notification center moved to Should and Could. |
| The mobile branches are not merged into `main` yet | Merge conflicts and differences between the apps late in the term | Merge the finished mobile branches into `main` before the midterm. The database is already shared, so the backend is consistent. |
| The Gemini free tier has low daily limits and can be overloaded | AI drafting may fail during a demo | Manual order entry always works. Use a lighter model if needed. Enter demo data only, because descriptions are sent to Google. |
| Business rules live in PostgreSQL functions | Harder to debug, and tied to Supabase | Small functions with stable error codes. Every migration is reviewed by the other developer. |
| A free Supabase project pauses after a week without use | The demo is unavailable | Open the project before each presentation. |
| The system starts empty | Charts and lists look empty in a demo | Enter demo data by hand before presenting. |
| OpenFreeMap has no SLA, and openrouteservice limits are unverified | The in-app map may fail | The map is a Could. The Google Maps button works from the address text. |
