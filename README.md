# Workdeck

Workdeck is a multi-company SaaS platform that lets service companies assign, schedule, and supervise the work of their field technicians. A typical customer is a company that installs and services air conditioners, where a manager runs a team of technicians.



The product requirements are defined in [docs/PRD.md](docs/PRD.md).

## Authors

| **Name** | **GitHub** | **Main responsibilities** |
| --- | --- | --- |
| Esad Tabakovic | @EssConcept | Web app |
| Amil Tabakovic | @amil-tabakovic | Mobile app |



## Stack

| **Part** | **Technology** |
| --- | --- |
| Web | Next.js, TypeScript, Tailwind CSS, shadcn/ui |
| Mobile | React Native, Expo, React Native Reusables |
| Backend | Supabase: PostgreSQL, Auth, Storage, Realtime, Edge Functions |
| Data access | `supabase-js` in both apps, with permissions enforced by Row Level Security |
| Web hosting | Vercel |
| Mobile delivery | Android APK built with EAS and installed through a link |
| Maps and routes | MapLibre React Native, OpenFreeMap tiles, openrouteservice, Google Maps URLs |

## User roles

| **Role** | **Application** | **Created by** | **Purpose** |
| --- | --- | --- | --- |
| System administrator | Web | One-off setup script | Manages companies and their managers |
| Manager | Web | System administrator | Assigns and supervises work |
| Technician | Android | Manager | Carries out work orders |

Each account has exactly one role. Managers and technicians belong to exactly one company and can never see another company's data.

## User flow

1. The system administrator creates a company and its first manager.
2. The manager adds technicians, then creates a work order with the client details, appointment, priority, category, checklist, and assigned technicians.
3. Each assigned technician gets a push notification, reviews the order, and accepts it or declines it with a reason. The manager approves or rejects each decline request.
4. After accepting, the technician sees the location on an in-app map with a route and can open the route in Google Maps. When all technicians have accepted, the order becomes `Scheduled` and work can start.
5. Each technician presses Start and Finish for their own work. During the work, technicians tick checklist items, add up to 3 photos per order, add their own comments, and capture the client's signature or give a reason why there is none.
6. The order becomes `Completed` once all technicians have finished and a signature or no-signature reason exists. Once the appointment start has passed, a manager can also finish work on a technician's behalf.
7. The manager follows the work through the dashboard, workload view, calendar, order details, and live notification center.

## Scope

The first version includes:

- Company and user management
- Work orders with client details stored on each order
- Confirmation, field execution, photos, and client signature
- Manager dashboard, workload view, and calendar
- Technician calendar and statistics
- In-app map with route, and driving through Google Maps
- Push notifications and a web notification center


## Repository structure

```text
workdeck/
├── apps/
│   ├── web/        # Next.js app and its feature specifications in tasks/
│   └── mobile/     # Expo app and its feature specifications in tasks/
├── docs/           # Shared product, technical, database, and design documentation
├── supabase/       # Shared backend (planned)
├── Claude.md       # Shared rules for AI coding agents
└── README.md
```

The `supabase/` folder will hold the backend shared by both apps, including its migrations and Edge Functions.

## Documentation

| **Document** | **Content** |
| --- | --- |
| [docs/PRD.md](docs/PRD.md) | Product requirements, scope, confirmed decisions, and statement of work |
| [docs/Tech.md](docs/Tech.md) | Technical design and implementation notes |
| [docs/db.md](docs/db.md) | Database schema and access rules |
| [docs/design.md](docs/design.md) | Design system and visual guidelines |
| [Claude.md](Claude.md) | Project rules for AI coding agents |
