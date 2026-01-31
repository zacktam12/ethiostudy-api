# Project Issues - Week 5-6: Core Business Logic

## Issue 23: Enrollment System - Free Course Enrollment
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `enrollment`, `api`, `week-5`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Implement POST /courses/:courseId/enroll endpoint for enrolling in free courses.

### Tasks
- [ ] Create EnrollmentController
- [ ] Implement enroll method
- [ ] Check if course is free (price = 0)
- [ ] Validate user not already enrolled
- [ ] Create enrollment record with ACTIVE status
- [ ] Initialize progress tracking
- [ ] Return enrollment confirmation
- [ ] Write unit tests

### API Specification
```
POST /api/v1/courses/{courseId}/enroll
Authorization: Bearer {access_token}

Response for Free Course (201 Created):
{
  "success": true,
  "message": "Enrollment successful",
  "data": {
    "enrollmentId": "enroll_123",
    "courseId": "course_123",
    "status": "ACTIVE",
    "progress": 0,
    "enrolledAt": "2024-01-20T10:30:00Z"
  }
}
```

### Acceptance Criteria
- Free courses enroll immediately
- Duplicate enrollment prevented
- Enrollment record created correctly
- Progress initialized at 0%
- Returns 201 on success

---

## Issue 24: Enrollment System - Paid Course Enrollment
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `enrollment`, `payment`, `api`, `week-5`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Handle enrollment for paid courses, creating payment record and returning payment URL.

### Tasks
- [ ] Check if course requires payment
- [ ] Create enrollment with PENDING status
- [ ] Create payment record
- [ ] Generate Chapa payment URL
- [ ] Return payment information
- [ ] Handle payment expiry
- [ ] Write unit tests

### API Specification
```
POST /api/v1/courses/{courseId}/enroll
Authorization: Bearer {access_token}

Response for Paid Course (200 OK):
{
  "success": true,
  "message": "Payment required",
  "data": {
    "enrollmentId": "enroll_123",
    "paymentUrl": "https://api.chapa.co/checkout/tx_123",
    "amount": 299.99,
    "currency": "ETB"
  }
}
```

### Acceptance Criteria
- Creates enrollment with PENDING status
- Payment record created
- Chapa payment URL generated
- Enrollment activated after payment
- Payment expires after 24 hours

---

## Issue 25: Chapa Payment Integration
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `payment`, `integration`, `week-5`  
**Priority:** High  
**Estimated Time:** 2 days

### Description
Integrate Chapa payment gateway for course payments.

### Tasks
- [ ] Install Chapa SDK or HTTP client
- [ ] Create PaymentService
- [ ] Implement payment initialization
- [ ] Generate unique transaction references
- [ ] Create payment verification endpoint
- [ ] Handle Chapa webhooks
- [ ] Update enrollment status on payment success
- [ ] Handle payment failures
- [ ] Implement payment retry logic
- [ ] Write unit tests

### Chapa Integration Points
- Initialize payment: Create payment session
- Verify payment: Check payment status
- Webhook: Receive payment notifications
- Handle callbacks: Success/failure redirects

### Acceptance Criteria
- Payment initialization works
- Webhook handles payment notifications
- Enrollment activated on successful payment
- Payment failures handled gracefully
- Transaction records maintained

---

## Issue 26: Payment Initialization Endpoint
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `payment`, `api`, `week-5`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create POST /payments/initialize endpoint to initialize payment for enrollment.

### Tasks
- [ ] Create PaymentController
- [ ] Implement initializePayment method
- [ ] Validate enrollment exists
- [ ] Check payment not already completed
- [ ] Initialize Chapa payment
- [ ] Update payment record with transaction details
- [ ] Return payment URL
- [ ] Write unit tests

### API Specification
```
POST /api/v1/payments/initialize
Authorization: Bearer {access_token}
Content-Type: application/json

Request Body:
{
  "enrollmentId": "enroll_123"
}

Response (200 OK):
{
  "success": true,
  "message": "Payment initialized",
  "data": {
    "paymentUrl": "https://api.chapa.co/checkout/tx_123",
    "transactionId": "tx_123",
    "amount": 299.99,
    "currency": "ETB",
    "expiresAt": "2024-01-21T10:30:00Z"
  }
}
```

### Acceptance Criteria
- Payment URL generated
- Transaction ID stored
- Expiry time set correctly
- Returns 404 for invalid enrollment

---

## Issue 27: Payment Webhook Handler
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `payment`, `webhook`, `week-5`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create webhook endpoint to handle Chapa payment notifications.

### Tasks
- [ ] Implement POST /payments/webhook
- [ ] Verify webhook signature
- [ ] Parse webhook payload
- [ ] Update payment status
- [ ] Activate enrollment on success
- [ ] Send confirmation email
- [ ] Log webhook events
- [ ] Handle duplicate notifications
- [ ] Write unit tests

### API Specification
```
POST /api/v1/payments/webhook
Content-Type: application/json

Request Body (from Chapa):
{
  "event": "payment.success",
  "data": {
    "transactionId": "tx_123",
    "reference": "ref_123",
    "amount": 299.99,
    "status": "success"
  }
}

Response (200 OK):
{
  "success": true,
  "message": "Webhook processed"
}
```

### Acceptance Criteria
- Webhook signature verified
- Payment status updated correctly
- Enrollment activated on success
- Duplicate notifications handled
- Webhook events logged

---

## Issue 28: Payment Verification Endpoint
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `payment`, `api`, `week-5`  
**Priority:** Medium  
**Estimated Time:** 1 day

### Description
Create GET /payments/:transactionId/verify endpoint to manually verify payment.

### Tasks
- [ ] Implement verifyPayment method
- [ ] Call Chapa verification API
- [ ] Update payment status based on response
- [ ] Activate enrollment if payment successful
- [ ] Return verification result
- [ ] Write unit tests

### API Specification
```
GET /api/v1/payments/{transactionId}/verify
Authorization: Bearer {access_token}

Response (200 OK):
{
  "success": true,
  "data": {
    "transactionId": "tx_123",
    "status": "SUCCESS",
    "amount": 299.99,
    "verifiedAt": "2024-01-20T10:30:00Z",
    "enrollmentStatus": "ACTIVE"
  }
}
```

### Acceptance Criteria
- Payment verification works
- Enrollment updated correctly
- Returns accurate payment status
- Handles verification failures

---

## Issue 29: Progress Tracking - Mark Lesson Complete
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `progress`, `api`, `week-6`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create POST /progress/lessons/:lessonId/complete endpoint to track lesson completion.

### Tasks
- [ ] Create ProgressController
- [ ] Implement markLessonComplete method
- [ ] Validate user enrolled in course
- [ ] Create or update progress record
- [ ] Mark lesson as COMPLETED
- [ ] Calculate overall course progress
- [ ] Check if course completed
- [ ] Return progress update
- [ ] Write unit tests

### API Specification
```
POST /api/v1/progress/lessons/{lessonId}/complete
Authorization: Bearer {access_token}
Content-Type: application/json

Request Body:
{
  "watchedDuration": 1800
}

Response (200 OK):
{
  "success": true,
  "message": "Lesson marked as completed",
  "data": {
    "enrollmentId": "enroll_123",
    "lessonId": "lesson_123",
    "status": "COMPLETED",
    "progress": 65,
    "totalCompleted": 15,
    "totalLessons": 24
  }
}
```

### Acceptance Criteria
- Lesson completion tracked
- Progress percentage calculated correctly
- Course completion detected
- Returns updated progress stats

---

## Issue 30: Get Enrollment Progress
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `progress`, `api`, `week-6`  
**Priority:** Medium  
**Estimated Time:** 1 day

### Description
Create GET /enrollments/:enrollmentId/progress endpoint to get detailed progress.

### Tasks
- [ ] Implement getEnrollmentProgress method
- [ ] Fetch enrollment with progress records
- [ ] Calculate completion statistics
- [ ] Include lesson-by-lesson progress
- [ ] Calculate time spent
- [ ] Return detailed progress data
- [ ] Write unit tests

### API Specification
```
GET /api/v1/enrollments/{enrollmentId}/progress
Authorization: Bearer {access_token}

Response (200 OK):
{
  "success": true,
  "data": {
    "enrollmentId": "enroll_123",
    "courseId": "course_123",
    "progress": 65,
    "completedLessons": 15,
    "totalLessons": 24,
    "timeSpent": 27000,
    "lessons": [
      {
        "lessonId": "lesson_123",
        "title": "Introduction to Limits",
        "status": "COMPLETED",
        "watchedDuration": 1800,
        "completedAt": "2024-01-20T10:30:00Z"
      }
    ]
  }
}
```

### Acceptance Criteria
- Progress calculated accurately
- Lesson details included
- Time spent tracked correctly
- Returns 404 for invalid enrollment

---

## Issue 31: User Enrollments List
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `enrollment`, `api`, `week-6`  
**Priority:** Medium  
**Estimated Time:** 1 day

### Description
Create GET /enrollments endpoint to list user's enrollments.

### Tasks
- [ ] Implement listEnrollments method
- [ ] Fetch user's enrollments with course details
- [ ] Include progress information
- [ ] Support filtering by status
- [ ] Add pagination
- [ ] Return formatted enrollment list
- [ ] Write unit tests

### API Specification
```
GET /api/v1/enrollments?status=ACTIVE&page=1&limit=10
Authorization: Bearer {access_token}

Response (200 OK):
{
  "success": true,
  "data": {
    "enrollments": [
      {
        "id": "enroll_123",
        "course": {
          "id": "course_123",
          "title": "Introduction to Calculus",
          "thumbnailUrl": "/uploads/courses/course_123/thumbnail.jpg",
          "teacher": {
            "name": "John Doe"
          }
        },
        "status": "ACTIVE",
        "progress": 65,
        "enrolledAt": "2024-01-15T10:30:00Z",
        "lastAccessedAt": "2024-01-20T10:30:00Z"
      }
    ],
    "pagination": {
      "total": 5,
      "page": 1,
      "limit": 10
    }
  }
}
```

### Acceptance Criteria
- Returns user's enrollments
- Progress data included
- Filtering and pagination working
- Requires authentication

---

## Issue 32: Quiz Creation Endpoint
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `quiz`, `api`, `week-6`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create POST /quizzes endpoint for teachers to create quizzes for lessons.

### Tasks
- [ ] Create QuizController
- [ ] Create CreateQuizDto with validation
- [ ] Implement quiz creation service
- [ ] Support multiple question types (multiple choice, true/false)
- [ ] Validate teacher owns the course
- [ ] Create quiz with questions and choices
- [ ] Return created quiz
- [ ] Write unit tests

### API Specification
```
POST /api/v1/quizzes
Authorization: Bearer {access_token}
Content-Type: application/json

Request Body:
{
  "lessonId": "lesson_123",
  "title": "Limits Quiz",
  "difficulty": "medium",
  "passingScore": 70,
  "questions": [
    {
      "question": "What is the limit of f(x) = x² as x approaches 2?",
      "questionType": "multiple_choice",
      "choices": [
        {"text": "2", "isCorrect": false},
        {"text": "4", "isCorrect": true},
        {"text": "8", "isCorrect": false}
      ]
    }
  ]
}

Response (201 Created):
{
  "success": true,
  "message": "Quiz created successfully",
  "data": {
    "id": "quiz_123",
    "lessonId": "lesson_123",
    "title": "Limits Quiz",
    "difficulty": "medium",
    "questionCount": 10
  }
}
```

### Acceptance Criteria
- Quiz created with all questions
- Multiple question types supported
- Only course owner can create quizzes
- Validation for correct answers

---

## Issue 33: Start Quiz Attempt
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `quiz`, `api`, `week-6`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create POST /quizzes/:quizId/start endpoint to begin a quiz attempt.

### Tasks
- [ ] Implement startQuizAttempt method
- [ ] Validate user enrolled in course
- [ ] Create attempt record with IN_PROGRESS status
- [ ] Return quiz questions (without correct answers)
- [ ] Set attempt start time
- [ ] Write unit tests

### API Specification
```
POST /api/v1/quizzes/{quizId}/start
Authorization: Bearer {access_token}

Response (201 Created):
{
  "success": true,
  "message": "Quiz attempt started",
  "data": {
    "attemptId": "attempt_123",
    "quizId": "quiz_123",
    "questions": [
      {
        "id": "question_123",
        "question": "What is the limit of f(x) = x² as x approaches 2?",
        "questionType": "multiple_choice",
        "choices": [
          {"id": "choice_1", "text": "2"},
          {"id": "choice_2", "text": "4"},
          {"id": "choice_3", "text": "8"}
        ]
      }
    ],
    "startedAt": "2024-01-20T10:30:00Z"
  }
}
```

### Acceptance Criteria
- Attempt created successfully
- Questions returned without answers
- Start time recorded
- Requires enrollment

---

## Issue 34: Submit Quiz Answers
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `quiz`, `api`, `week-6`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create POST /attempts/:attemptId/submit endpoint to submit quiz answers.

### Tasks
- [ ] Implement submitQuizAnswers method
- [ ] Validate attempt exists and is IN_PROGRESS
- [ ] Save user's answers
- [ ] Calculate quiz score
- [ ] Determine pass/fail status
- [ ] Update attempt status to COMPLETED
- [ ] Update progress if quiz passed
- [ ] Return results
- [ ] Write unit tests

### API Specification
```
POST /api/v1/attempts/{attemptId}/submit
Authorization: Bearer {access_token}
Content-Type: application/json

Request Body:
{
  "answers": [
    {
      "questionId": "question_123",
      "selectedChoiceId": "choice_456"
    }
  ]
}

Response (200 OK):
{
  "success": true,
  "message": "Quiz submitted successfully",
  "data": {
    "attemptId": "attempt_123",
    "score": 80,
    "passingScore": 70,
    "passed": true,
    "totalQuestions": 10,
    "correctAnswers": 8,
    "completedAt": "2024-01-20T10:35:00Z"
  }
}
```

### Acceptance Criteria
- Answers submitted successfully
- Score calculated correctly
- Pass/fail determined accurately
- Attempt marked as completed
- Progress updated if passed

---

## Issue 35: Get Quiz Results
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `quiz`, `api`, `week-6`  
**Priority:** Medium  
**Estimated Time:** 1 day

### Description
Create GET /attempts/:attemptId/results endpoint to view quiz results.

### Tasks
- [ ] Implement getQuizResults method
- [ ] Fetch attempt with answers
- [ ] Include correct/incorrect breakdown
- [ ] Show user's selected answers vs correct answers
- [ ] Calculate time taken
- [ ] Return detailed results
- [ ] Write unit tests

### API Specification
```
GET /api/v1/attempts/{attemptId}/results
Authorization: Bearer {access_token}

Response (200 OK):
{
  "success": true,
  "data": {
    "attemptId": "attempt_123",
    "score": 80,
    "passed": true,
    "timeTaken": 300,
    "questions": [
      {
        "question": "What is the limit of f(x) = x² as x approaches 2?",
        "userAnswer": "4",
        "correctAnswer": "4",
        "isCorrect": true
      }
    ],
    "completedAt": "2024-01-20T10:35:00Z"
  }
}
```

### Acceptance Criteria
- Results show detailed breakdown
- User's answers compared with correct answers
- Time taken calculated
- Requires user to own the attempt

---

## Issue 36: Certificate Generation
**Milestone:** Learning Platform Core (Week 6)  
**Labels:** `certificate`, `feature`, `week-6`  
**Priority:** Medium  
**Estimated Time:** 1 day

### Description
Generate completion certificates when users complete courses.

### Tasks
- [ ] Create CertificateService
- [ ] Design certificate template
- [ ] Implement PDF generation
- [ ] Include course details and completion date
- [ ] Generate unique certificate ID
- [ ] Store certificate record
- [ ] Create GET /certificates/:id endpoint
- [ ] Write unit tests

### API Specification
```
GET /api/v1/enrollments/{enrollmentId}/certificate
Authorization: Bearer {access_token}

Response (200 OK):
{
  "success": true,
  "data": {
    "certificateId": "cert_123",
    "studentName": "John Doe",
    "courseName": "Introduction to Calculus",
    "completionDate": "2024-01-20",
    "certificateUrl": "/certificates/cert_123.pdf"
  }
}
```

### Acceptance Criteria
- Certificate generated for completed courses
- PDF generated with proper formatting
- Certificate ID is unique
- Certificate downloadable
- Only available for completed courses
