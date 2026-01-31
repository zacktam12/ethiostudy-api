# Project Issues - Week 3-4: User & Course Management

## Issue 11: Teacher Application Endpoint
**Milestone:** Course Management System (Week 4)  
**Labels:** `teacher`, `api`, `week-3`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create POST /teachers/apply endpoint for users to apply for teacher status.

### Tasks
- [ ] Create TeachersController
- [ ] Create ApplyTeacherDto with validation
- [ ] Implement teacher application service
- [ ] Create teacher record with PENDING status
- [ ] Validate user doesn't already have teacher status
- [ ] Return application confirmation
- [ ] Add authentication guard
- [ ] Write unit tests

### API Specification
```
POST /api/v1/teachers/apply
Authorization: Bearer {access_token}
Content-Type: application/json

Request Body:
{
  "headline": "Mathematics Instructor",
  "bio": "Experienced teacher with 5+ years...",
  "expertise": ["Mathematics", "Calculus", "Algebra"]
}

Response (201 Created):
{
  "success": true,
  "message": "Teacher application submitted",
  "data": {
    "id": "teacher_123",
    "userId": "user_123",
    "headline": "Mathematics Instructor",
    "status": "PENDING",
    "createdAt": "2024-01-20T10:30:00Z"
  }
}
```

### Acceptance Criteria
- Teacher application creates record with PENDING status
- Duplicate applications prevented
- Returns 201 on successful application
- Requires valid JWT token

---

## Issue 12: Teacher Verification Document Upload
**Milestone:** Course Management System (Week 4)  
**Labels:** `teacher`, `file-upload`, `week-3`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create POST /teachers/verification endpoint for uploading verification documents.

### Tasks
- [ ] Implement document upload method
- [ ] Configure multer for document storage
- [ ] Validate file types (PDF, JPG, PNG)
- [ ] Limit file size to 5MB
- [ ] Create verification record in database
- [ ] Store document securely
- [ ] Return upload confirmation
- [ ] Write unit tests

### API Specification
```
POST /api/v1/teachers/verification
Authorization: Bearer {access_token}
Content-Type: multipart/form-data

Request Body (form-data):
documentType: degree_certificate
document: [file] (PDF/JPG/PNG, max 5MB)

Response (201 Created):
{
  "success": true,
  "message": "Verification document uploaded",
  "data": {
    "id": "verify_123",
    "documentType": "degree_certificate",
    "status": "PENDING",
    "uploadedAt": "2024-01-20T10:30:00Z"
  }
}
```

### Acceptance Criteria
- Document uploads successfully
- File type and size validated
- Verification record created
- Secure file storage implemented

---

## Issue 13: Course Category Management
**Milestone:** Course Management System (Week 4)  
**Labels:** `course`, `api`, `week-3`  
**Priority:** Medium  
**Estimated Time:** 1 day

### Description
Create endpoints for managing course categories.

### Tasks
- [ ] Create CategoryController
- [ ] Implement GET /categories (list all)
- [ ] Implement POST /categories (create - admin only)
- [ ] Implement PUT /categories/:id (update - admin only)
- [ ] Implement DELETE /categories/:id (delete - admin only)
- [ ] Add slug generation for categories
- [ ] Add role-based access control
- [ ] Write unit tests

### API Specification
```
GET /api/v1/categories
Response (200 OK):
{
  "success": true,
  "data": {
    "categories": [
      {
        "id": "cat_123",
        "name": "Mathematics",
        "slug": "mathematics",
        "description": "Math courses",
        "courseCount": 25
      }
    ]
  }
}
```

### Acceptance Criteria
- All CRUD operations working
- Admin-only operations protected
- Category slugs auto-generated
- Course counts calculated correctly

---

## Issue 14: Create Course Endpoint
**Milestone:** Course Management System (Week 4)  
**Labels:** `course`, `api`, `week-3`  
**Priority:** High  
**Estimated Time:** 2 days

### Description
Create POST /courses endpoint for teachers to create new courses.

### Tasks
- [ ] Create CoursesController
- [ ] Create CreateCourseDto with validation
- [ ] Implement course creation service
- [ ] Configure multer for thumbnail and video uploads
- [ ] Generate unique slug from title
- [ ] Set course status to DRAFT by default
- [ ] Validate teacher is approved
- [ ] Store thumbnail and preview video
- [ ] Return created course data
- [ ] Write unit tests

### API Specification
```
POST /api/v1/courses
Authorization: Bearer {access_token}
Content-Type: multipart/form-data

Request Body (form-data):
title: Introduction to Calculus
description: Learn calculus fundamentals...
categoryId: cat_123
price: 299.99
educationalLevel: university
thumbnail: [file] (image)
previewVideo: [file] (video, optional)

Response (201 Created):
{
  "success": true,
  "message": "Course created successfully",
  "data": {
    "id": "course_123",
    "title": "Introduction to Calculus",
    "slug": "introduction-to-calculus",
    "description": "Learn calculus fundamentals...",
    "price": 299.99,
    "status": "DRAFT",
    "teacher": {
      "name": "John Doe",
      "headline": "Mathematics Instructor"
    }
  }
}
```

### Acceptance Criteria
- Course created with DRAFT status
- Slug generated uniquely
- Files uploaded and stored
- Only approved teachers can create courses
- Returns 201 on success

---

## Issue 15: Get Course Details Endpoint
**Milestone:** Course Management System (Week 4)  
**Labels:** `course`, `api`, `week-3`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create GET /courses/:id endpoint to retrieve detailed course information.

### Tasks
- [ ] Implement getCourseById method
- [ ] Fetch course with all relations (teacher, sections, lessons)
- [ ] Calculate total lessons and duration
- [ ] Include enrollment statistics
- [ ] Include rating statistics
- [ ] Return formatted course data
- [ ] Handle not found errors
- [ ] Write unit tests

### API Specification
```
GET /api/v1/courses/{courseId}

Response (200 OK):
{
  "success": true,
  "data": {
    "id": "course_123",
    "title": "Introduction to Calculus",
    "description": "Learn calculus fundamentals...",
    "price": 299.99,
    "totalRating": 4.5,
    "totalEnrollments": 500,
    "totalLessons": 24,
    "teacher": {
      "id": "teacher_123",
      "name": "John Doe",
      "headline": "Mathematics Instructor",
      "totalStudents": 1500
    },
    "sections": [
      {
        "id": "section_123",
        "title": "Limits and Continuity",
        "lessons": 5,
        "duration": "3h 30m"
      }
    ]
  }
}
```

### Acceptance Criteria
- Course details retrieved with all relations
- Statistics calculated correctly
- Returns 404 for non-existent courses
- Public access (no auth required)

---

## Issue 16: Update Course Endpoint
**Milestone:** Course Management System (Week 4)  
**Labels:** `course`, `api`, `week-4`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create PUT /courses/:id endpoint for teachers to update their courses.

### Tasks
- [ ] Implement updateCourse method
- [ ] Create UpdateCourseDto
- [ ] Validate teacher owns the course
- [ ] Handle file uploads for thumbnail/video
- [ ] Update course data in database
- [ ] Handle slug regeneration if title changes
- [ ] Return updated course data
- [ ] Write unit tests

### API Specification
```
PUT /api/v1/courses/{courseId}
Authorization: Bearer {access_token}
Content-Type: multipart/form-data

Request Body (form-data):
title: Advanced Calculus (optional)
description: Updated description (optional)
price: 399.99 (optional)
thumbnail: [file] (optional)

Response (200 OK):
{
  "success": true,
  "message": "Course updated successfully",
  "data": {
    "id": "course_123",
    "title": "Advanced Calculus",
    "slug": "advanced-calculus",
    "price": 399.99,
    "updatedAt": "2024-01-20T10:30:00Z"
  }
}
```

### Acceptance Criteria
- Only course owner can update
- Partial updates supported
- File uploads handled properly
- Slug updated if title changes
- Returns 403 if not owner

---

## Issue 17: List Courses with Filters
**Milestone:** Course Management System (Week 4)  
**Labels:** `course`, `api`, `week-4`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create GET /courses endpoint with filtering, sorting, and pagination.

### Tasks
- [ ] Implement listCourses method
- [ ] Add query parameters for filters (category, level, price)
- [ ] Add sorting options (popularity, rating, newest)
- [ ] Implement pagination (page, limit)
- [ ] Add search by title/description
- [ ] Calculate response metadata (total, pages)
- [ ] Return paginated results
- [ ] Write unit tests

### API Specification
```
GET /api/v1/courses?category=mathematics&level=university&page=1&limit=20&sort=rating

Response (200 OK):
{
  "success": true,
  "data": {
    "courses": [
      {
        "id": "course_123",
        "title": "Introduction to Calculus",
        "slug": "introduction-to-calculus",
        "price": 299.99,
        "rating": 4.5,
        "enrollments": 500,
        "thumbnailUrl": "/uploads/courses/course_123/thumbnail.jpg",
        "teacher": {
          "name": "John Doe",
          "headline": "Mathematics Instructor"
        }
      }
    ],
    "pagination": {
      "total": 50,
      "page": 1,
      "limit": 20,
      "totalPages": 3
    }
  }
}
```

### Acceptance Criteria
- Filtering works for all specified fields
- Sorting works correctly
- Pagination implemented properly
- Search returns relevant results
- Performance optimized for large datasets

---

## Issue 18: Course Section Management
**Milestone:** Course Management System (Week 4)  
**Labels:** `course`, `api`, `week-4`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Create endpoints for managing course sections (create, update, delete, reorder).

### Tasks
- [ ] Create SectionsController
- [ ] Implement POST /courses/:courseId/sections (create)
- [ ] Implement PUT /sections/:id (update)
- [ ] Implement DELETE /sections/:id (delete)
- [ ] Implement PATCH /sections/reorder (reorder sections)
- [ ] Validate teacher owns the course
- [ ] Handle section ordering
- [ ] Write unit tests

### API Specification
```
POST /api/v1/courses/{courseId}/sections
Authorization: Bearer {access_token}
Content-Type: application/json

Request Body:
{
  "title": "Limits and Continuity",
  "order": 1
}

Response (201 Created):
{
  "success": true,
  "message": "Section created successfully",
  "data": {
    "id": "section_123",
    "courseId": "course_123",
    "title": "Limits and Continuity",
    "order": 1,
    "createdAt": "2024-01-20T10:30:00Z"
  }
}
```

### Acceptance Criteria
- CRUD operations work correctly
- Section ordering maintained
- Only course owner can manage sections
- Deleting section removes associated lessons

---

## Issue 19: Lesson Management Endpoints
**Milestone:** Course Management System (Week 4)  
**Labels:** `course`, `api`, `week-4`  
**Priority:** High  
**Estimated Time:** 2 days

### Description
Create endpoints for managing lessons within sections.

### Tasks
- [ ] Create LessonsController
- [ ] Implement POST /sections/:sectionId/lessons (create)
- [ ] Implement PUT /lessons/:id (update)
- [ ] Implement DELETE /lessons/:id (delete)
- [ ] Configure video upload with multer
- [ ] Validate video file types and sizes
- [ ] Store lesson content and video
- [ ] Handle lesson ordering
- [ ] Write unit tests

### API Specification
```
POST /api/v1/sections/{sectionId}/lessons
Authorization: Bearer {access_token}
Content-Type: multipart/form-data

Request Body (form-data):
title: Introduction to Limits
content: Lesson content text...
duration: 1800 (in seconds)
order: 1
video: [file] (video file)

Response (201 Created):
{
  "success": true,
  "message": "Lesson created successfully",
  "data": {
    "id": "lesson_123",
    "sectionId": "section_123",
    "title": "Introduction to Limits",
    "duration": 1800,
    "videoUrl": "/uploads/lessons/lesson_123/video.mp4",
    "order": 1
  }
}
```

### Acceptance Criteria
- Lessons created with video upload
- Video file validation working
- CRUD operations functional
- Only course owner can manage lessons
- Lesson ordering maintained

---

## Issue 20: File Upload System
**Milestone:** Course Management System (Week 4)  
**Labels:** `infrastructure`, `file-upload`, `week-4`  
**Priority:** High  
**Estimated Time:** 1 day

### Description
Implement a robust file upload system for images, videos, and documents.

### Tasks
- [ ] Configure multer with proper storage
- [ ] Create file validation utilities
- [ ] Implement file type validation
- [ ] Implement file size limits
- [ ] Create file naming strategy (unique names)
- [ ] Organize files by type (images, videos, documents)
- [ ] Create file deletion utility
- [ ] Add file serving endpoints
- [ ] Implement security measures
- [ ] Write unit tests

### File Upload Requirements
- Images: JPG, PNG, max 5MB
- Videos: MP4, max 100MB
- Documents: PDF, max 5MB
- Unique filenames to prevent collisions
- Secure file storage outside public directory
- File serving with proper MIME types

### Acceptance Criteria
- All file types upload successfully
- File validation working correctly
- File size limits enforced
- Files stored securely
- Files served correctly with proper headers

---

## Issue 21: Publish Course Endpoint
**Milestone:** Course Management System (Week 4)  
**Labels:** `course`, `api`, `week-4`  
**Priority:** Medium  
**Estimated Time:** 1 day

### Description
Create endpoint to publish a course (change status from DRAFT to PUBLISHED).

### Tasks
- [ ] Implement publishCourse method
- [ ] Validate course has required content (sections, lessons)
- [ ] Validate course has thumbnail and description
- [ ] Check teacher is approved
- [ ] Update course status to PUBLISHED
- [ ] Send notification to admin
- [ ] Return updated course
- [ ] Write unit tests

### API Specification
```
POST /api/v1/courses/{courseId}/publish
Authorization: Bearer {access_token}

Response (200 OK):
{
  "success": true,
  "message": "Course published successfully",
  "data": {
    "id": "course_123",
    "title": "Introduction to Calculus",
    "status": "PUBLISHED",
    "publishedAt": "2024-01-20T10:30:00Z"
  }
}
```

### Acceptance Criteria
- Course validation checks pass
- Status changes to PUBLISHED
- Only complete courses can be published
- Only course owner can publish
- Returns validation errors if incomplete

---

## Issue 22: Get Teacher's Courses
**Milestone:** Course Management System (Week 4)  
**Labels:** `teacher`, `api`, `week-4`  
**Priority:** Medium  
**Estimated Time:** 1 day

### Description
Create GET /teachers/me/courses endpoint for teachers to view their courses.

### Tasks
- [ ] Implement getTeacherCourses method
- [ ] Fetch all courses by authenticated teacher
- [ ] Include course statistics (enrollments, ratings)
- [ ] Support filtering by status (DRAFT, PUBLISHED)
- [ ] Add pagination
- [ ] Return formatted course list
- [ ] Write unit tests

### API Specification
```
GET /api/v1/teachers/me/courses?status=PUBLISHED&page=1&limit=10
Authorization: Bearer {access_token}

Response (200 OK):
{
  "success": true,
  "data": {
    "courses": [
      {
        "id": "course_123",
        "title": "Introduction to Calculus",
        "status": "PUBLISHED",
        "enrollments": 500,
        "rating": 4.5,
        "revenue": 149950.00,
        "createdAt": "2024-01-15T10:30:00Z"
      }
    ],
    "pagination": {
      "total": 5,
      "page": 1,
      "limit": 10,
      "totalPages": 1
    }
  }
}
```

### Acceptance Criteria
- Returns only authenticated teacher's courses
- Statistics calculated correctly
- Filtering and pagination working
- Requires teacher authentication
