# Workdeck

Workdeck is a SaaS platform for service companies to manage customers, locations and devices, cases and work orders, employees and technicians, scheduling, field service work, service reports with PDF export, and dashboard updates.

## Authors

| **Name** | **GitHub** | **Main responsibilities** |
| --- | --- | --- |
| Esad Tabakovic | @EssConcept | Web app |
| Amil Tabakovic | @amil-tabakovic | Mobile app |

## Stack

| **Part** | **Technology** |
| --- | --- |
| Backend | Supabase |
| Web front end | Next.js, TypeScript, Tailwind CSS, shadcn/ui |
| Database | Supabase |
| Mobile | React Native, Expo |
| Cloud | // |
| LLM provider | |

## User roles

- **Customer:** reports a problem and provides information about the location and device.
- **Office employee:** creates a case with the customer, location, device, and problem description.
- **Manager:** assigns a technician, visit date, and priority, then monitors completed work and follow-up needs.
- **Field technician:** reviews assigned jobs and service history, records work, findings, parts, time, and photos, and completes the job and service report.

## User flow

1. A customer reports a problem with a device.
2. An employee creates a case with the customer, location, device, and problem description.
3. A manager assigns a technician, visit date, and priority.
4. The technician sees the job details, contact information, appointment, and service history in the mobile app.
5. The technician starts work, completes the checklist, and records findings, parts used, time, and photos. After finishing, the technician records the result and completes the job. The system creates a service report that can be saved or exported as a PDF.
6. The web dashboard reflects the completion, time spent, work performed, and any follow-up needs.

## Documentation

| **Document** | **Content** |
| --- | --- |
| [docs/PRD.md](docs/PRD.md) | Product requirements, users, and user flow |
| [docs/Tech.md](docs/Tech.md) | Technical stack and implementation notes |
| [docs/db.md](docs/db.md) | Database design and data model |
| [docs/design.md](docs/design.md) | UI/UX design, screens, and design decisions |
