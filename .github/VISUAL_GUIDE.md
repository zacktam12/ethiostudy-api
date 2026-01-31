# EthioStudy API - Visual Project Structure

## 📅 8-Week Timeline

```
Week 1-2: Foundation Setup
├── Sprint 1
│   ├── Project Setup & Database
│   ├── Authentication System
│   └── User Management
│
Week 3-4: Course Management
├── Sprint 2
│   ├── Teacher Verification
│   ├── Course CRUD
│   └── Content Management
│
Week 5-6: Core Business Logic
├── Sprint 3
│   ├── Enrollment System
│   ├── Payment Integration
│   ├── Progress Tracking
│   └── Quiz System
│
Week 7-8: Advanced Features
└── Sprint 4
    ├── AI Integration
    ├── Admin Dashboard
    ├── Testing & Security
    └── Documentation
```

---

## 🎯 Milestone Dependencies

```
┌─────────────────────────────────────────────────────────────────┐
│                     PROJECT TIMELINE                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Milestone 1: MVP Auth & User Management (Week 2)                │
│  ┌──────────────────────────────────────────────────┐           │
│  │ Issues #1-10 | Authentication | User Management   │           │
│  └──────────────────────────────────────────────────┘           │
│                          ↓                                        │
│  Milestone 2: Course Management System (Week 4)                  │
│  ┌──────────────────────────────────────────────────┐           │
│  │ Issues #11-22 | Teachers | Courses | Content      │           │
│  └──────────────────────────────────────────────────┘           │
│                          ↓                                        │
│  Milestone 3: Learning Platform Core (Week 6)                    │
│  ┌──────────────────────────────────────────────────┐           │
│  │ Issues #23-36 | Enrollment | Payment | Progress   │           │
│  └──────────────────────────────────────────────────┘           │
│                          ↓                                        │
│  Milestone 4: Complete Platform (Week 8)                         │
│  ┌──────────────────────────────────────────────────┐           │
│  │ Issues #37-52 | AI | Admin | Testing | Deploy     │           │
│  └──────────────────────────────────────────────────┘           │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     CLIENT APPLICATIONS                       │
│                  (Web, Mobile, Third-party)                   │
└─────────────────────────────────────────────────────────────┘
                              │
                              ↓
┌─────────────────────────────────────────────────────────────┐
│                    API GATEWAY / NGINX                        │
│              (Rate Limiting, Load Balancing)                  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ↓
┌─────────────────────────────────────────────────────────────┐
│                   NESTJS API SERVER                           │
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │ Auth Module  │  │ User Module  │  │Teacher Module│     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │Course Module │  │ Quiz Module  │  │Payment Module│     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │Progress Mod. │  │Rating Module │  │ Admin Module │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
│                                                               │
└─────────────────────────────────────────────────────────────┘
                              │
                              ↓
┌─────────────────────────────────────────────────────────────┐
│                       DATA LAYER                              │
│                                                               │
│  ┌────────────────┐  ┌────────────────┐  ┌──────────────┐ │
│  │   PostgreSQL   │  │  File Storage  │  │    Redis     │ │
│  │   (Prisma ORM) │  │  (Local/S3)    │  │   (Cache)    │ │
│  └────────────────┘  └────────────────┘  └──────────────┘ │
└─────────────────────────────────────────────────────────────┘
                              │
                              ↓
┌─────────────────────────────────────────────────────────────┐
│                  EXTERNAL SERVICES                            │
│                                                               │
│  ┌────────────────┐  ┌────────────────┐  ┌──────────────┐ │
│  │ Chapa Payment  │  │  AI Service    │  │Email Service │ │
│  │   Gateway      │  │  (OpenAI)      │  │(Nodemailer)  │ │
│  └────────────────┘  └────────────────┘  └──────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

---

## 📊 Database Schema Overview

```
┌──────────┐       ┌───────────┐       ┌──────────┐
│   User   │───────│  Teacher  │───────│  Course  │
└──────────┘       └───────────┘       └──────────┘
     │                    │                   │
     │                    │                   │
     ├─────────┬──────────┼──────────┬────────┤
     │         │          │          │        │
     ↓         ↓          ↓          ↓        ↓
┌──────────┐ ┌────────────┐  ┌──────────┐ ┌─────────┐
│Enrollment│ │Verification│  │ Section  │ │Category │
└──────────┘ └────────────┘  └──────────┘ └─────────┘
     │                             │
     │                             ↓
     │                        ┌──────────┐
     │                        │  Lesson  │
     │                        └──────────┘
     │                             │
     ├─────────────┬───────────────┤
     │             │               │
     ↓             ↓               ↓
┌──────────┐  ┌──────────┐   ┌──────────┐
│ Progress │  │  Payment │   │   Quiz   │
└──────────┘  └──────────┘   └──────────┘
     │                             │
     │                             ├───────────┐
     │                             │           │
     ↓                             ↓           ↓
┌──────────┐                  ┌──────────┐ ┌─────────┐
│  Rating  │                  │ Question │ │ Attempt │
└──────────┘                  └──────────┘ └─────────┘
                                   │           │
                                   ↓           ↓
                              ┌──────────┐ ┌─────────┐
                              │  Choice  │ │ Answer  │
                              └──────────┘ └─────────┘
```

---

## 🔐 Authentication Flow

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │
       │ 1. POST /auth/register or /auth/login
       │    { email, password }
       ↓
┌──────────────────┐
│  Auth Controller │
└────────┬─────────┘
         │
         │ 2. Validate credentials
         │    Hash password (argon2)
         ↓
┌──────────────────┐
│   Auth Service   │
└────────┬─────────┘
         │
         │ 3. Create/find user
         ↓
┌──────────────────┐
│   User Service   │
└────────┬─────────┘
         │
         │ 4. Generate JWT tokens
         │    - Access Token (1h)
         │    - Refresh Token (7d)
         ↓
┌──────────────────┐
│   JWT Service    │
└────────┬─────────┘
         │
         │ 5. Return tokens
         ↓
┌──────────────────┐
│     Client       │
│  Stores tokens   │
└──────────────────┘
```

---

## 💳 Payment Flow

```
1. Student Enrolls         2. Create Payment        3. Redirect to Chapa
┌─────────────┐            ┌─────────────┐          ┌─────────────┐
│   Student   │───────────▶│   API       │─────────▶│   Chapa     │
└─────────────┘            └─────────────┘          └─────────────┘
                                                            │
                                                            │
                                                            ↓
4. Student Pays            5. Webhook Notification   ┌─────────────┐
┌─────────────┐            ┌─────────────┐          │   Chapa     │
│   Student   │◀───────────│   API       │◀─────────│   Webhook   │
└─────────────┘            └─────────────┘          └─────────────┘
                                  │
                                  │
                                  ↓
                           6. Activate Enrollment
                           ┌─────────────┐
                           │  Database   │
                           └─────────────┘
```

---

## 📚 Learning Flow

```
1. Enroll in Course
       │
       ↓
2. Access Lessons
       │
       ├──────────────────┐
       │                  │
       ↓                  ↓
3. Watch Video      4. Take Quiz
       │                  │
       ↓                  ↓
5. Mark Complete   6. Submit Answers
       │                  │
       ↓                  ↓
7. Track Progress  8. Get Score
       │                  │
       └──────┬───────────┘
              │
              ↓
9. Check if Course Complete
       │
       ├────────────┬─────────────┐
       │            │             │
     [No]         [Yes]         [Yes]
       │            │             │
       ↓            ↓             ↓
Continue      Pass Quiz?   Generate Certificate
Learning      Requirement
```

---

## 🔄 Development Workflow

```
┌────────────────────────────────────────────────────────────┐
│                    DEVELOPMENT CYCLE                         │
└────────────────────────────────────────────────────────────┘

1. Pick Issue from Backlog
          ↓
2. Move to "In Progress"
          ↓
3. Create Feature Branch
          ↓
4. Write Code + Tests
          ↓
5. Run Tests Locally
          ↓
     [Pass?] ──No──→ Fix Issues ──┐
          │                        │
        Yes                        │
          ↓                        │
6. Commit & Push ←─────────────────┘
          ↓
7. Create Pull Request
          ↓
8. Move to "Code Review"
          ↓
9. Code Review
          ↓
     [Approved?] ──No──→ Address Feedback ──┐
          │                                  │
        Yes                                  │
          ↓                                  │
10. Merge to Main ←──────────────────────────┘
          ↓
11. Move to "Done"
          ↓
12. Deploy to Staging/Production
```

---

## 📈 Issue Distribution by Week

```
Week 1-2: ██████████ (10 issues)
Week 3-4: ████████████ (12 issues)
Week 5-6: ██████████████ (14 issues)
Week 7-8: ████████████████ (16 issues)

Total: 52 issues
```

---

## 🎯 Priority Distribution

```
High Priority:    ███████████████████████ (60%)
Medium Priority:  ██████████████ (35%)
Low Priority:     ██ (5%)
```

---

## 🏷️ Component Breakdown

```
Authentication:   ████ (5 issues)
User Management:  ███ (4 issues)
Teacher:          █████ (6 issues)
Course:           ████████ (10 issues)
Enrollment:       ████ (5 issues)
Payment:          ████ (5 issues)
Progress:         ███ (4 issues)
Quiz:             █████ (6 issues)
Rating:           ███ (4 issues)
Admin:            ████ (5 issues)
AI:               ██ (2 issues)
Analytics:        ██ (2 issues)
Infrastructure:   ████ (5 issues)
Testing/Docs:     ███ (4 issues)
```

---

## 🔗 Critical Path

```
Issue #1 (Project Setup)
    ↓
Issue #2 (Database Schema)
    ↓
Issue #3 (JWT Auth)
    ↓
Issue #4 (Registration)
    ↓
Issue #5 (Login)
    ↓
Issue #14 (Create Course) ← Issue #11 (Teacher Apply)
    ↓
Issue #18 (Sections)
    ↓
Issue #19 (Lessons)
    ↓
Issue #23 (Enrollment) ← Issue #25 (Payment)
    ↓
Issue #29 (Progress Tracking)
    ↓
Issue #32 (Quiz)
    ↓
Issue #39 (Rating)
    ↓
Issue #50 (Security Audit)
    ↓
Issue #52 (Deployment Docs)
```

---

## 📊 Velocity Tracking Template

```
Sprint 1 (Week 1-2):
Planned:   ██████████ (10 issues)
Completed: __________ (track here)
Velocity:  ____%

Sprint 2 (Week 3-4):
Planned:   ████████████ (12 issues)
Completed: __________ (track here)
Velocity:  ____%

Sprint 3 (Week 5-6):
Planned:   ██████████████ (14 issues)
Completed: __________ (track here)
Velocity:  ____%

Sprint 4 (Week 7-8):
Planned:   ████████████████ (16 issues)
Completed: __________ (track here)
Velocity:  ____%
```

---

## 🎉 Celebration Points

```
Week 2:  🎊 Authentication Works!
         └─ Team lunch to celebrate foundation

Week 4:  🎊 Courses Live!
         └─ Demo to stakeholders

Week 6:  🎊 Payments Working!
         └─ Happy hour celebration

Week 8:  🎊 Launch Ready!
         └─ Big team celebration & demo
```

---

## 📝 Daily Standup Board

```
┌─────────────┬─────────────┬─────────────┐
│  YESTERDAY  │    TODAY    │  BLOCKERS   │
├─────────────┼─────────────┼─────────────┤
│             │             │             │
│ - Issue #X  │ - Issue #Y  │ - None      │
│ - PR Review │ - Testing   │ - Waiting   │
│             │             │   for API   │
│             │             │   key       │
└─────────────┴─────────────┴─────────────┘
```

---

## 🚀 Quick Start Commands

```bash
# Setup
npm install
npx prisma migrate dev
npm run start:dev

# Development
npm run start:dev        # Start with watch
npm run test            # Run tests
npm run lint            # Check code

# Database
npx prisma studio       # Open DB GUI
npx prisma generate     # Generate client

# Deployment
npm run build           # Build for prod
npm run start:prod      # Run production
```

---

**Remember:** This is a living document. Update it as the project evolves!
