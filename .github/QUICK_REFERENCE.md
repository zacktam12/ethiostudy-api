# Quick Reference Card - EthioStudy API

## 📊 Project At-a-Glance

| Aspect | Details |
|--------|---------|
| **Duration** | 8 weeks |
| **Milestones** | 4 |
| **Total Issues** | 52 |
| **Sprints** | 4 (2 weeks each) |
| **Base URL** | http://localhost:3000/api/v1 |

---

## 🎯 Milestones Overview

| # | Milestone | Week | Issues | Focus |
|---|-----------|------|--------|-------|
| 1 | MVP Auth & User Management | 2 | 10 | Authentication, User profiles, Database |
| 2 | Course Management System | 4 | 12 | Teachers, Courses, Content, Files |
| 3 | Learning Platform Core | 6 | 14 | Enrollment, Payment, Progress, Quizzes |
| 4 | Complete Platform | 8 | 16 | AI, Admin, Analytics, Polish |

---

## 📁 Key Files Reference

```
.github/
├── MILESTONES.md          # Milestone definitions
├── ISSUES_WEEK_1_2.md     # Week 1-2 issues (Foundation)
├── ISSUES_WEEK_3_4.md     # Week 3-4 issues (Courses)
├── ISSUES_WEEK_5_6.md     # Week 5-6 issues (Learning)
├── ISSUES_WEEK_7_8.md     # Week 7-8 issues (Advanced)
├── KANBAN_BOARD.md        # Board structure
├── SETUP_GUIDE.md         # GitHub setup instructions
├── PROJECT_SUMMARY.md     # Complete overview
└── QUICK_REFERENCE.md     # This file
```

---

## 🏷️ Essential Labels

### Priority
- 🔴 `priority: high` - Critical, blocking
- 🟡 `priority: medium` - Important
- 🟢 `priority: low` - Nice to have

### Component
- `authentication` - Auth system
- `course` - Course management
- `payment` - Payment processing
- `quiz` - Quiz system
- `admin` - Admin features

### Week
- `week-1` through `week-8`

---

## 🚀 Sprint Schedule

### Sprint 1: Foundation (Week 1-2)
**Goal:** Working authentication & user management  
**Issues:** #1-10  
**Key Deliverables:**
- ✅ Project setup
- ✅ Database schema
- ✅ JWT authentication
- ✅ User registration/login
- ✅ Profile management

### Sprint 2: Courses (Week 3-4)
**Goal:** Teachers can create courses  
**Issues:** #11-22  
**Key Deliverables:**
- ✅ Teacher verification
- ✅ Course CRUD
- ✅ File uploads
- ✅ Sections & lessons

### Sprint 3: Learning (Week 5-6)
**Goal:** Students can enroll and learn  
**Issues:** #23-36  
**Key Deliverables:**
- ✅ Enrollment system
- ✅ Chapa payment
- ✅ Progress tracking
- ✅ Quiz system
- ✅ Certificates

### Sprint 4: Polish (Week 7-8)
**Goal:** Production-ready platform  
**Issues:** #37-52  
**Key Deliverables:**
- ✅ AI quiz generation
- ✅ Ratings & reviews
- ✅ Admin dashboard
- ✅ Testing & security
- ✅ Documentation

---

## 🔧 Tech Stack Cheat Sheet

### Core
```bash
Framework:   NestJS + TypeScript
ORM:         Prisma
Database:    PostgreSQL
Auth:        JWT + argon2
```

### Key Dependencies
```bash
npm install @nestjs/common @nestjs/core @nestjs/platform-express
npm install @prisma/client prisma
npm install @nestjs/jwt @nestjs/passport passport-jwt
npm install argon2
npm install class-validator class-transformer
```

### Dev Dependencies
```bash
npm install -D @nestjs/cli @nestjs/testing
npm install -D jest ts-jest supertest
npm install -D @types/node @types/jest
npm install -D eslint prettier
```

---

## 📝 Common Commands

### Development
```bash
npm install              # Install dependencies
npm run start:dev        # Start in watch mode
npm run build            # Build for production
npm run start:prod       # Run production build
```

### Database
```bash
npx prisma migrate dev   # Run migrations
npx prisma generate      # Generate client
npx prisma studio        # Open GUI
npx prisma db push       # Push schema changes
```

### Testing
```bash
npm run test             # Run unit tests
npm run test:e2e         # Run E2E tests
npm run test:cov         # Coverage report
```

### Linting
```bash
npm run lint             # Run ESLint
npm run format           # Format with Prettier
```

---

## 🌐 API Endpoints Quick Access

### Authentication
```
POST /auth/register      # Register user
POST /auth/login         # Login user
```

### Users
```
GET  /users/me           # Get profile
PUT  /users/me           # Update profile
```

### Teachers
```
POST /teachers/apply              # Apply for teacher
POST /teachers/verification       # Upload documents
GET  /teachers/me/courses         # Get my courses
```

### Courses
```
GET  /courses                     # List courses
POST /courses                     # Create course
GET  /courses/:id                 # Get course
PUT  /courses/:id                 # Update course
POST /courses/:id/publish         # Publish course
```

### Enrollment
```
POST /courses/:id/enroll          # Enroll in course
GET  /enrollments                 # My enrollments
GET  /enrollments/:id/progress    # Get progress
```

### Quizzes
```
POST /quizzes                     # Create quiz
POST /quizzes/generate            # AI generate
POST /quizzes/:id/start           # Start attempt
POST /attempts/:id/submit         # Submit answers
```

### Admin
```
GET  /admin/teachers/pending      # Pending verifications
POST /admin/teachers/:id/approve  # Approve teacher
GET  /admin/courses               # All courses
GET  /admin/analytics             # Platform stats
```

---

## 🎯 Issue Priorities by Week

### Week 1 (Must Complete)
1. ⭐ Issue #1: Project setup
2. ⭐ Issue #2: Database schema
3. ⭐ Issue #3: JWT setup
4. ⭐ Issue #4: Registration

### Week 2 (Must Complete)
1. ⭐ Issue #5: Login
2. ⭐ Issue #9: Module setup
3. Issue #6-8: Profile & security
4. Issue #10: Documentation

### Week 3 (Critical Path)
1. ⭐ Issue #11: Teacher application
2. ⭐ Issue #14: Create course
3. ⭐ Issue #15: Get course
4. Issue #12-13: Verification & categories

### Week 4 (Critical Path)
1. ⭐ Issue #18: Sections
2. ⭐ Issue #19: Lessons
3. ⭐ Issue #20: File uploads
4. Issue #16-17, #21-22: Course features

---

## 📋 Daily Standup Template

### What I did yesterday:
- Completed Issue #X
- Made progress on Issue #Y
- Fixed bug in Z

### What I'm doing today:
- Working on Issue #A
- Code review for PR #B
- Testing feature C

### Blockers:
- Waiting for X
- Need help with Y
- Issue with Z

---

## ✅ Definition of Done

- [ ] Code implementation complete
- [ ] Unit tests written (>80% coverage)
- [ ] API docs updated (Swagger)
- [ ] Code reviewed & approved
- [ ] Tested in dev environment
- [ ] No critical bugs
- [ ] Performance validated
- [ ] Merged to main

---

## 🔐 Security Checklist

- [ ] JWT properly configured
- [ ] Passwords hashed (argon2)
- [ ] Input validation everywhere
- [ ] File uploads validated
- [ ] Rate limiting enabled
- [ ] CORS configured
- [ ] Security headers (Helmet)
- [ ] SQL injection prevented
- [ ] XSS protection enabled

---

## 🐛 Troubleshooting Quick Fixes

### Database Issues
```bash
# Reset database
npx prisma migrate reset

# Force push schema
npx prisma db push --force-reset
```

### Build Issues
```bash
# Clean and rebuild
rm -rf dist node_modules
npm install
npm run build
```

### Test Issues
```bash
# Clear Jest cache
npm run test -- --clearCache

# Run specific test
npm run test -- auth.service.spec.ts
```

---

## 📊 Project Metrics

### Velocity Target
- Week 1-2: ~10 issues
- Week 3-4: ~12 issues
- Week 5-6: ~14 issues
- Week 7-8: ~16 issues

### Quality Targets
- Test Coverage: >80%
- API Response: <200ms
- Bug Rate: <5%
- Uptime: 99.9%

---

## 🎉 Milestone Celebrations

**Week 2:** 🎊 Authentication works! Pizza party?  
**Week 4:** 🎊 Courses live! Team lunch?  
**Week 6:** 🎊 Payments work! Happy hour?  
**Week 8:** 🎊 Launch ready! Big celebration!

---

## 📞 Quick Contacts

| Role | Responsibility | Contact |
|------|----------------|---------|
| Tech Lead | Architecture & decisions | TBD |
| Backend Dev | API development | TBD |
| DevOps | Infrastructure | TBD |
| QA | Testing | TBD |
| Product Owner | Requirements | TBD |

---

## 🔗 Useful Links

- [Project Board](https://github.com/Tesfatsion-Gudeta/ethiostudy-api/projects/1)
- [Repository](https://github.com/Tesfatsion-Gudeta/ethiostudy-api)
- [API Docs](http://localhost:3000/api/docs)
- [NestJS Docs](https://docs.nestjs.com/)
- [Prisma Docs](https://www.prisma.io/docs)

---

## 💡 Pro Tips

1. **Start with database schema** - Get it right early
2. **Test as you go** - Don't wait until the end
3. **Document as you code** - Update Swagger immediately
4. **Small PRs** - Easier to review, faster to merge
5. **Ask for help** - Don't stay blocked
6. **Celebrate wins** - Recognize progress

---

**Last Updated:** 2024-01-31  
**Version:** 1.0  
**Print this and keep it handy!** 📄
