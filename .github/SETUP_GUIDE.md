# GitHub Issues and Milestones Creation Guide

This guide provides instructions for creating all 52 issues and 4 milestones for the EthioStudy API project.

## Prerequisites

- Admin or write access to the repository
- GitHub account
- Familiarity with GitHub Issues and Projects

---

## Part 1: Create Milestones

Go to: `https://github.com/Tesfatsion-Gudeta/ethiostudy-api/milestones/new`

### Milestone 1: MVP Authentication & User Management

**Title:** MVP Authentication & User Management (Week 2)

**Due Date:** 2 weeks from project start

**Description:**
```
Implement core authentication and user management functionality.

Goals:
- User registration and login working
- JWT authentication implemented
- Basic profile management functional
- Database setup complete with all necessary tables

Deliverables:
- Authentication system with JWT
- User registration and login endpoints
- Profile CRUD operations
- Database schema implemented
- Development environment ready

Issues: #1-10
```

---

### Milestone 2: Course Management System

**Title:** Course Management System (Week 4)

**Due Date:** 4 weeks from project start

**Description:**
```
Implement course creation, teacher verification, and content management.

Goals:
- Teachers can create and manage courses
- Teacher verification workflow operational
- File upload system for course materials
- Course categorization system

Deliverables:
- Course CRUD endpoints
- Teacher verification system
- File upload functionality (images, videos, documents)
- Course categorization
- Basic API documentation

Issues: #11-22
```

---

### Milestone 3: Learning Platform Core

**Title:** Learning Platform Core (Week 6)

**Due Date:** 6 weeks from project start

**Description:**
```
Implement enrollment, payment, and learning progress tracking.

Goals:
- Students can enroll in courses
- Payment integration with Chapa
- Progress tracking system
- Quiz functionality
- Course completion tracking

Deliverables:
- Enrollment system
- Payment integration (Chapa)
- Progress tracking endpoints
- Quiz system (creation and submission)
- Course completion logic

Issues: #23-36
```

---

### Milestone 4: Complete Platform

**Title:** Complete Platform (Week 8)

**Due Date:** 8 weeks from project start

**Description:**
```
Complete all advanced features and prepare for deployment.

Goals:
- AI quiz generation
- Rating and review system
- Admin dashboard functionality
- Analytics and reporting
- Complete testing coverage
- Production-ready documentation

Deliverables:
- AI quiz generation integration
- Ratings and reviews system
- Admin dashboard endpoints
- Analytics and reporting
- Complete testing suite
- Final documentation
- Ready for deployment

Issues: #37-52
```

---

## Part 2: Create Labels

Go to: `https://github.com/Tesfatsion-Gudeta/ethiostudy-api/labels`

Create the following labels:

### Priority Labels
| Label | Color | Description |
|-------|-------|-------------|
| `priority: high` | #d73a4a | Critical features, blocking issues |
| `priority: medium` | #fbca04 | Important but not blocking |
| `priority: low` | #0e8a16 | Nice to have, can be deferred |

### Component Labels
| Label | Color | Description |
|-------|-------|-------------|
| `authentication` | #1d76db | Authentication system |
| `user-management` | #1d76db | User management |
| `teacher` | #5319e7 | Teacher management |
| `course` | #0052cc | Course management |
| `enrollment` | #006b75 | Enrollment system |
| `payment` | #c5def5 | Payment processing |
| `progress` | #bfdadc | Progress tracking |
| `quiz` | #d4c5f9 | Quiz system |
| `rating` | #f9d0c4 | Rating and review system |
| `admin` | #e99695 | Admin functionality |
| `ai` | #c2e0c6 | AI integration |
| `analytics` | #fef2c0 | Analytics and reporting |
| `notification` | #bfd4f2 | Notification system |

### Type Labels
| Label | Color | Description |
|-------|-------|-------------|
| `api` | #0075ca | API endpoint |
| `database` | #d876e3 | Database changes |
| `infrastructure` | #5319e7 | Infrastructure/setup |
| `security` | #d93f0b | Security-related |
| `file-upload` | #fbca04 | File upload functionality |
| `integration` | #0e8a16 | External service integration |
| `documentation` | #0075ca | Documentation updates |
| `testing` | #d876e3 | Testing-related tasks |

### Week Labels
| Label | Color | Description |
|-------|-------|-------------|
| `week-1` | #e99695 | Week 1 tasks |
| `week-2` | #f9d0c4 | Week 2 tasks |
| `week-3` | #fef2c0 | Week 3 tasks |
| `week-4` | #c2e0c6 | Week 4 tasks |
| `week-5` | #bfdadc | Week 5 tasks |
| `week-6` | #c5def5 | Week 6 tasks |
| `week-7` | #bfd4f2 | Week 7 tasks |
| `week-8` | #d4c5f9 | Week 8 tasks |

---

## Part 3: Create Project Board

1. Go to: `https://github.com/Tesfatsion-Gudeta/ethiostudy-api/projects/new`
2. Choose "Board" layout
3. Name it: "EthioStudy API Development"
4. Add columns:
   - Backlog
   - To Do
   - In Progress
   - Code Review
   - Testing
   - Done

5. Enable automation:
   - Auto-move to "In Progress" when PR opened
   - Auto-move to "Done" when PR merged

---

## Part 4: Create Issues

### Option A: Manual Creation (Recommended for small teams)

For each issue in the issue files (ISSUES_WEEK_*.md), create a new issue:

1. Go to: `https://github.com/Tesfatsion-Gudeta/ethiostudy-api/issues/new`
2. Copy the issue title
3. Copy the issue body (description, tasks, API spec, acceptance criteria)
4. Add appropriate labels
5. Assign to milestone
6. Add to project board (Backlog column)
7. Click "Submit new issue"

### Option B: GitHub CLI (Recommended for bulk creation)

Install GitHub CLI: https://cli.github.com/

```bash
# Authenticate
gh auth login

# Navigate to repository
cd /path/to/ethiostudy-api

# Create issues from templates (you'll need to create individual scripts)
# Example for Issue #1:
gh issue create \
  --title "Project Initialization and Setup" \
  --body-file .github/templates/issue-1.md \
  --label "infrastructure,setup,week-1" \
  --milestone "MVP Authentication & User Management (Week 2)" \
  --project "EthioStudy API Development"
```

### Option C: Use GitHub API with Script

Create a Node.js script to bulk create issues:

```javascript
// create-issues.js
const { Octokit } = require("@octokit/rest");
const fs = require("fs");

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN
});

const owner = "Tesfatsion-Gudeta";
const repo = "ethiostudy-api";

async function createIssue(issueData) {
  try {
    const response = await octokit.issues.create({
      owner,
      repo,
      title: issueData.title,
      body: issueData.body,
      labels: issueData.labels,
      milestone: issueData.milestone
    });
    console.log(`Created issue #${response.data.number}: ${issueData.title}`);
  } catch (error) {
    console.error(`Error creating issue: ${issueData.title}`, error.message);
  }
}

// Run the script
// Parse your markdown files and create issues
// This is a template - you'll need to implement the parsing logic
```

---

## Part 5: Issue Creation Order

Create issues in the following order to respect dependencies:

### Week 1 Issues (Create first)
- Issue #1: Project Initialization and Setup
- Issue #2: Database Schema Design and Setup
- Issue #3: Authentication System - JWT Setup
- Issue #4: User Registration Endpoint

### Week 2 Issues
- Issue #5: User Login Endpoint
- Issue #6: Get User Profile Endpoint
- Issue #7: Update User Profile Endpoint
- Issue #8: Rate Limiting Implementation
- Issue #9: Core Module Setup
- Issue #10: API Documentation Setup

### Continue with remaining weeks...

---

## Part 6: Issue Template

When creating issues manually, use this format:

```markdown
## Description
[Brief description of what needs to be done]

## Tasks
- [ ] Task 1
- [ ] Task 2
- [ ] Task 3

## API Specification (if applicable)
```
[API details]
```

## Acceptance Criteria
- [ ] Criteria 1
- [ ] Criteria 2
- [ ] Criteria 3

## Dependencies
- Depends on: #X
- Blocks: #Y

## Estimated Time
X days

## Additional Notes
[Any additional information]
```

---

## Part 7: Assign Issues

After creating issues:

1. **Assign to team members** based on expertise:
   - Backend developers: Most issues
   - DevOps: Issues #1, #20, #52
   - Security specialist: Issues #8, #50
   - AI specialist: Issues #37, #38

2. **Set priorities** using labels:
   - High priority: Foundation and critical path items
   - Medium priority: Important features
   - Low priority: Nice-to-have features

3. **Link related issues**:
   - Use "Depends on" in issue descriptions
   - Reference related issues with #issue_number

---

## Part 8: Project Board Organization

1. **Add all issues to project board**
2. **Organize by priority in Backlog**
3. **Move Week 1 issues to "To Do"**
4. **Set up board views**:
   - View by Milestone
   - View by Week
   - View by Assignee
   - View by Priority

---

## Part 9: Communication

After setup is complete:

1. **Announce to team**:
   - Share project board link
   - Explain board workflow
   - Set expectations for daily standups

2. **Documentation**:
   - Link to API documentation
   - Link to development setup guide
   - Link to contribution guidelines

3. **Regular updates**:
   - Daily standup meetings
   - Weekly sprint reviews
   - Bi-weekly retrospectives

---

## Quick Start Checklist

- [ ] Create 4 milestones
- [ ] Create all labels
- [ ] Create project board with columns
- [ ] Create all 52 issues
- [ ] Add issues to project board
- [ ] Assign issues to milestones
- [ ] Add appropriate labels to issues
- [ ] Move Week 1 issues to "To Do"
- [ ] Assign issues to team members
- [ ] Announce to team
- [ ] Start development!

---

## Automation Tips

### GitHub Actions for Issue Management

Create `.github/workflows/issue-automation.yml`:

```yaml
name: Issue Automation

on:
  issues:
    types: [opened, labeled]
  pull_request:
    types: [opened, closed]

jobs:
  automate:
    runs-on: ubuntu-latest
    steps:
      - name: Add to project board
        uses: actions/add-to-project@v0.5.0
        with:
          project-url: https://github.com/orgs/YOUR_ORG/projects/1
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

---

## Monitoring Progress

### Weekly Review Checklist

- [ ] Review completed issues
- [ ] Update project board
- [ ] Identify blockers
- [ ] Adjust timelines if needed
- [ ] Celebrate wins!

### Metrics to Track

- **Velocity**: Issues completed per week
- **Cycle time**: Time from "To Do" to "Done"
- **Lead time**: Time from issue creation to completion
- **Blocked issues**: Number and duration
- **Bug rate**: Issues reopened or bugs found

---

## Troubleshooting

### Issue: Can't create milestones
**Solution:** You need admin access. Contact repository owner.

### Issue: Labels not appearing
**Solution:** Refresh the page or clear browser cache.

### Issue: Project board automation not working
**Solution:** Check repository settings > Actions > General > Workflow permissions.

### Issue: Too many issues to create manually
**Solution:** Use GitHub CLI or API script for bulk creation.

---

## Additional Resources

- [GitHub Issues Documentation](https://docs.github.com/en/issues)
- [GitHub Projects Documentation](https://docs.github.com/en/issues/planning-and-tracking-with-projects)
- [GitHub CLI Documentation](https://cli.github.com/manual/)
- [GitHub API Documentation](https://docs.github.com/en/rest)

---

## Support

For questions or issues with this setup, contact the project lead or create a discussion in the repository.
