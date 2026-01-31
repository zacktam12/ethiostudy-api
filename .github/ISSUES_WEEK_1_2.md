# Project Issues - Week 1-2: Foundation Setup

## Issue 1: Project Initialization and Setup
**Milestone:** MVP Authentication & User Management (Week 2)  
**Labels:** `setup`, `infrastructure`, `week-1`  
**Priority:** High  
**Estimated Time:** 2 days

### Description
Set up the project foundation with NestJS, configure development environment, and establish coding standards.

### Tasks
- [x] Initialize NestJS project with TypeScript
- [x] Configure ESLint and Prettier
- [x] Set up Git repository and .gitignore
- [x] Create environment configuration (.env.example)
- [x] Configure package.json with necessary scripts
- [ ] Set up Docker Compose for PostgreSQL
- [ ] Configure logging system
- [ ] Set up error handling middleware
- [ ] Create project structure documentation

### Acceptance Criteria
- Project runs successfully with `npm start`
- Linting and formatting work correctly
- Environment variables properly configured
- Docker containers start successfully
- README.md has setup instructions

---

## Issue 2: Database Schema Design and Setup
**Milestone:** MVP Authentication & User Management (Week 2)  
**Labels:** `database`, `prisma`, `week-1`  
**Priority:** High  
**Estimated Time:** 2 days

### Description
Design and implement the complete database schema using Prisma ORM, including all tables for users, courses, enrollments, and supporting entities.

### Tasks
- [ ] Design ER diagram for the complete system
- [ ] Create Prisma schema for User model
- [ ] Create Prisma schema for Teacher model
- [ ] Create Prisma schema for Course and Section models
- [ ] Create Prisma schema for Enrollment and Progress models
- [ ] Create Prisma schema for Quiz and Question models
- [ ] Create Prisma schema for Payment and Rating models
- [ ] Set up database migrations
- [ ] Create seed data for development
- [ ] Document database relationships

### Acceptance Criteria
- All Prisma models defined correctly
- Database migrations run successfully
- Relationships between models properly configured
- Seed data populates successfully
- Prisma Client generates without errors

### Database Models Needed
- User (email, password, firstName, lastName, phoneNumber, role, avatarUrl)
- Teacher (userId, headline, bio, expertise, status, totalStudents)
- Course (teacherId, title, slug, description, price, status, categoryId, thumbnailUrl, previewVideoUrl, educationalLevel)
- Section (courseId, title, order)
- Lesson (sectionId, title, content, videoUrl, duration, order)
- Enrollment (userId, courseId, status, progress, enrolledAt, completedAt)
- Progress (enrollmentId, lessonId, status, watchedDuration, completedAt)
- Quiz (lessonId, title, difficulty, passingScore)
- Question (quizId, question, questionType)
- Choice (questionId, text, isCorrect)
- Attempt (enrollmentId, quizId, score, status, startedAt, completedAt)
- Answer (attemptId, questionId, selectedChoiceId)
- Payment (enrollmentId, amount, currency, status, paymentMethod, transactionId, chapaReference)
- Rating (courseId, userId, rating, comment, isVerified)
- Verification (teacherId, documentType, documentUrl, status, notes)
- Category (name, slug, description)

---

## Issue 3: Authentication System - JWT Setup
**Milestone:** MVP Authentication & User Management (Week 2)  
**Labels:** `authentication`, `security`, `week-1`  
**Priority:** High  
**Estimated Time:** 2 days

### Description
Implement JWT-based authentication system with access tokens and refresh tokens.

### Tasks
- [ ] Install and configure @nestjs/jwt and @nestjs/passport
- [ ] Create JWT strategy with Passport
- [ ] Implement JWT token generation service
- [ ] Create access token with 1-hour expiry
- [ ] Create refresh token with 7-day expiry
- [ ] Implement token refresh endpoint
- [ ] Create JWT authentication guard
- [ ] Add token validation middleware
- [ ] Implement secure token storage strategy
- [ ] Create authentication decorators (@CurrentUser)

### Acceptance Criteria
- JWT tokens generate correctly with proper payload
- Access tokens expire after 1 hour
- Refresh tokens work for token renewal
- Authentication guard protects routes properly
- Token validation catches invalid/expired tokens
- Unit tests for authentication service pass

---

## Issue 4: User Registration Endpoint
**Milestone:** MVP Authentication & User Management (Week 2)  
**Labels:** `authentication`, `api`, `week-1`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create POST /auth/register endpoint for new user registration with email/password.

### Tasks
- [ ] Create AuthController with register method
- [ ] Create RegisterDto with validation
- [ ] Implement password hashing with argon2
- [ ] Validate email uniqueness
- [ ] Create user in database
- [ ] Generate JWT tokens on successful registration
- [ ] Return user object and tokens
- [ ] Add error handling for duplicate emails
- [ ] Add input validation (email format, password strength)
- [ ] Write unit tests for registration

### API Specification
```
POST /api/v1/auth/register
Content-Type: application/json

Request Body:
{
  "email": "student@example.com",
  "password": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe",
  "phoneNumber": "+251911234567"
}

Response (201 Created):
{
  "success": true,
  "message": "Registration successful",
  "data": {
    "user": {
      "id": "user_123",
      "email": "student@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "STUDENT"
    },
    "tokens": {
      "accessToken": "eyJhbGciOiJIUzI1NiIs...",
      "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
      "expiresIn": 3600
    }
  }
}
```

### Acceptance Criteria
- Endpoint returns 201 on successful registration
- User created in database with hashed password
- JWT tokens returned in response
- Duplicate email returns 409 Conflict
- Invalid input returns 400 Bad Request
- Password is never stored in plain text

---

## Issue 5: User Login Endpoint
**Milestone:** MVP Authentication & User Management (Week 2)  
**Labels:** `authentication`, `api`, `week-2`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create POST /auth/login endpoint for user authentication with email/password.

### Tasks
- [ ] Create login method in AuthController
- [ ] Create LoginDto with validation
- [ ] Implement password verification with argon2
- [ ] Find user by email
- [ ] Verify password hash
- [ ] Generate JWT tokens on successful login
- [ ] Return user object and tokens
- [ ] Add rate limiting for login attempts
- [ ] Add error handling for invalid credentials
- [ ] Write unit tests for login

### API Specification
```
POST /api/v1/auth/login
Content-Type: application/json

Request Body:
{
  "email": "student@example.com",
  "password": "SecurePass123!"
}

Response (200 OK):
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "user_123",
      "email": "student@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "STUDENT"
    },
    "tokens": {
      "accessToken": "eyJhbGciOiJIUzI1NiIs...",
      "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
      "expiresIn": 3600
    }
  }
}
```

### Acceptance Criteria
- Endpoint returns 200 on successful login
- JWT tokens returned in response
- Invalid credentials return 401 Unauthorized
- Rate limiting prevents brute force attacks
- User last login timestamp updated

---

## Issue 6: Get User Profile Endpoint
**Milestone:** MVP Authentication & User Management (Week 2)  
**Labels:** `user-management`, `api`, `week-2`  
**Priority:** Medium  
**Estimated Time:** 1 day

### Description
Create GET /users/me endpoint to retrieve authenticated user's profile information.

### Tasks
- [ ] Create UsersController
- [ ] Implement getCurrentUser method
- [ ] Apply JWT authentication guard
- [ ] Fetch user data from database
- [ ] Include enrollment statistics
- [ ] Return formatted user profile
- [ ] Add error handling for not found
- [ ] Write unit tests

### API Specification
```
GET /api/v1/users/me
Authorization: Bearer {access_token}

Response (200 OK):
{
  "success": true,
  "data": {
    "id": "user_123",
    "email": "student@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "STUDENT",
    "phoneNumber": "+251911234567",
    "avatarUrl": "/uploads/profile/user_123/avatar.jpg",
    "createdAt": "2024-01-20T10:30:00Z",
    "enrollmentCount": 5,
    "completedCourses": 2
  }
}
```

### Acceptance Criteria
- Endpoint requires valid JWT token
- Returns user profile with stats
- Unauthorized access returns 401
- User not found returns 404

---

## Issue 7: Update User Profile Endpoint
**Milestone:** MVP Authentication & User Management (Week 2)  
**Labels:** `user-management`, `api`, `week-2`  
**Priority:** Medium  
**Estimated Time:** 1 day

### Description
Create PUT /users/me endpoint to update user profile information including avatar upload.

### Tasks
- [ ] Implement updateProfile method
- [ ] Create UpdateProfileDto
- [ ] Set up multer for file uploads
- [ ] Configure file storage for avatars
- [ ] Validate image file types and sizes
- [ ] Update user data in database
- [ ] Handle avatar upload and storage
- [ ] Return updated profile
- [ ] Add file validation middleware
- [ ] Write unit tests

### API Specification
```
PUT /api/v1/users/me
Authorization: Bearer {access_token}
Content-Type: multipart/form-data

Request Body (form-data):
firstName: John
lastName: Smith
phoneNumber: +251922334455
avatar: [file] (optional)

Response (200 OK):
{
  "success": true,
  "message": "Profile updated successfully",
  "data": {
    "id": "user_123",
    "email": "student@example.com",
    "firstName": "John",
    "lastName": "Smith",
    "phoneNumber": "+251922334455",
    "avatarUrl": "/uploads/profile/user_123/avatar.jpg"
  }
}
```

### Acceptance Criteria
- Profile fields update successfully
- Avatar upload works with validation
- File size limited to 5MB
- Only image files accepted (jpg, png)
- Old avatar file removed on update

---

## Issue 8: Rate Limiting Implementation
**Milestone:** MVP Authentication & User Management (Week 2)  
**Labels:** `security`, `middleware`, `week-2`  
**Priority:** Medium  
**Estimated Time:** 1 day

### Description
Implement rate limiting middleware to prevent API abuse (100 requests per minute per IP).

### Tasks
- [ ] Install @nestjs/throttler
- [ ] Configure global rate limiting
- [ ] Set limit to 100 requests per minute
- [ ] Add custom rate limit decorators
- [ ] Configure different limits for auth endpoints
- [ ] Add rate limit headers to responses
- [ ] Test rate limiting behavior
- [ ] Document rate limiting policy

### Acceptance Criteria
- Rate limiting applies globally
- Returns 429 when limit exceeded
- Rate limit headers included in response
- Different limits for different endpoint types
- Rate limiting documented in API docs

---

## Issue 9: Core Module Setup
**Milestone:** MVP Authentication & User Management (Week 2)  
**Labels:** `architecture`, `modules`, `week-2`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Set up NestJS module structure for the application (Auth, Users, Courses, etc.).

### Tasks
- [ ] Create AuthModule with controllers and services
- [ ] Create UsersModule with controllers and services
- [ ] Create shared PrismaModule for database access
- [ ] Create ConfigModule for environment variables
- [ ] Set up module imports and exports
- [ ] Configure global providers
- [ ] Create common DTOs and decorators
- [ ] Set up validation pipes globally
- [ ] Document module architecture

### Acceptance Criteria
- All modules properly configured
- Dependencies correctly injected
- Global providers work across modules
- Validation pipes work on all endpoints
- Module structure documented

---

## Issue 10: API Documentation Setup
**Milestone:** MVP Authentication & User Management (Week 2)  
**Labels:** `documentation`, `swagger`, `week-2`  
**Priority:** Medium  
**Estimated Time:** 1 day

### Description
Set up Swagger/OpenAPI documentation for the API endpoints.

### Tasks
- [ ] Install @nestjs/swagger
- [ ] Configure Swagger module
- [ ] Add API decorators to controllers
- [ ] Document request/response schemas
- [ ] Add authentication to Swagger UI
- [ ] Configure Swagger UI settings
- [ ] Add examples to API documentation
- [ ] Generate OpenAPI spec file
- [ ] Make Swagger UI accessible at /api/docs

### Acceptance Criteria
- Swagger UI accessible at /api/docs
- All endpoints documented
- Request/response schemas visible
- Authentication testable in Swagger
- Examples provided for complex requests
