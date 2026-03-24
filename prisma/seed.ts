import 'dotenv/config';
import {
  PrismaClient,
  UserRole,
  VerificationStatus,
  CourseStatus,
  PaymentStatus,
  ProgressStatus,
  QuestionType,
  NotificationType,
  QuizAttemptStatus,
} from '../generated/prisma/client';
import * as argon2 from 'argon2';

import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Starting database seeding...');

  // Clear existing data (in correct order due to foreign key constraints)
  console.log('🧹 Clearing existing data...');
  await prisma.$executeRawUnsafe('DELETE FROM "_UserWishlist";');
  await prisma.lessonAnswer.deleteMany();
  await prisma.lessonQuestion.deleteMany();
  await prisma.lessonNote.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.rating.deleteMany();
  await prisma.certificate.deleteMany();
  await prisma.payoutRequest.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.lessonProgress.deleteMany();
  await prisma.studentAnswer.deleteMany();
  await prisma.quizAttempt.deleteMany();
  await prisma.choice.deleteMany();
  await prisma.question.deleteMany();
  await prisma.quiz.deleteMany();
  await prisma.lessonResource.deleteMany();
  await prisma.lesson.deleteMany();
  await prisma.enrollment.deleteMany();
  await prisma.section.deleteMany();
  await prisma.course.deleteMany();
  await prisma.category.deleteMany();
  await prisma.teacherVerification.deleteMany();
  await prisma.teacherProfile.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();

  // Hash passwords with Argon2
  const passwordHash = await argon2.hash('Password123!');

  // ========== CREATE USERS ==========
  console.log('👥 Creating users...');

  // Create Admin
  const admin = await prisma.user.create({
    data: {
      email: 'admin@ethiostudy.com',
      password: passwordHash,
      firstName: 'System',
      lastName: 'Admin',
      role: UserRole.ADMIN,
      phoneNumber: '+251911111111',
      bio: 'Platform administrator responsible for managing Ethio-Study',
      isEmailVerified: true,
    },
  });

  // Create Teachers
  const teachers = await Promise.all([
    prisma.user.create({
      data: {
        email: 'alemayehu.math@ethiostudy.com',
        password: passwordHash,
        firstName: 'Alemayehu',
        lastName: 'Kebede',
        role: UserRole.TEACHER,
        phoneNumber: '+251922222222',
        bio: 'Mathematics instructor with 10+ years of teaching experience at Addis Ababa University',
        isEmailVerified: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'selam.physics@ethiostudy.com',
        password: passwordHash,
        firstName: 'Selam',
        lastName: 'Tesfaye',
        role: UserRole.TEACHER,
        phoneNumber: '+251933333333',
        bio: 'Physics professor specializing in quantum mechanics and classical physics',
        isEmailVerified: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'beki.computer@ethiostudy.com',
        password: passwordHash,
        firstName: 'Beki',
        lastName: 'Abebe',
        role: UserRole.TEACHER,
        phoneNumber: '+251944444444',
        bio: 'Software engineer and computer science instructor with industry experience',
        isEmailVerified: true,
      },
    }),
  ]);

  // Create Students
  const students = await Promise.all([
    prisma.user.create({
      data: {
        email: 'student1@ethiostudy.com',
        password: passwordHash,
        firstName: 'Mikias',
        lastName: 'Girma',
        role: UserRole.STUDENT,
        phoneNumber: '+251955555555',
        bio: 'Computer Science student at Addis Ababa University',
        isEmailVerified: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'student2@ethiostudy.com',
        password: passwordHash,
        firstName: 'Hana',
        lastName: 'Mohammed',
        role: UserRole.STUDENT,
        phoneNumber: '+251966666666',
        bio: 'High school student preparing for university entrance exams',
        isEmailVerified: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'student3@ethiostudy.com',
        password: passwordHash,
        firstName: 'Dawit',
        lastName: 'Teklu',
        role: UserRole.STUDENT,
        phoneNumber: '+251977777777',
        bio: 'Engineering student interested in mathematics and physics',
        isEmailVerified: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'student4@ethiostudy.com',
        password: passwordHash,
        firstName: 'Eyerusalem',
        lastName: 'Assefa',
        role: UserRole.STUDENT,
        phoneNumber: '+251988888888',
        bio: 'University student majoring in Business Administration',
      },
    }),
    prisma.user.create({
      data: {
        email: 'student5@ethiostudy.com',
        password: passwordHash,
        firstName: 'Yohannes',
        lastName: 'Haile',
        role: UserRole.STUDENT,
        phoneNumber: '+251999999999',
        bio: 'High school graduate preparing for university',
      },
    }),
  ]);

  // ========== CREATE TEACHER PROFILES ==========
  console.log('👨‍🏫 Creating teacher profiles...');

  const teacherProfiles = await Promise.all([
    prisma.teacherProfile.create({
      data: {
        userId: teachers[0].id,
        headline: 'Senior Mathematics Instructor',
        bio: 'Specializing in Calculus, Algebra, and Statistics. PhD in Mathematics from AAU.',
        expertise: ['Calculus', 'Algebra', 'Statistics', 'Trigonometry'],
        status: VerificationStatus.APPROVED,
        totalEarnings: 12500.75,
        availableBalance: 8500.75, // Assuming they withdrew 4,000 previously
        savedBankName: 'Commercial Bank of Ethiopia',
        savedAccountName: 'Alemayehu Kebede',
        savedAccountNumber: '1000123456789',
        socialLinks: {
          twitter: 'https://twitter.com/mathprof',
          linkedin: 'https://linkedin.com/in/mathprof',
          website: 'https://mathprof.com',
        },
      },
    }),
    prisma.teacherProfile.create({
      data: {
        userId: teachers[1].id,
        headline: 'Physics Professor',
        bio: 'Teaching physics for 15+ years. MSc in Physics with research in quantum mechanics.',
        expertise: [
          'Classical Physics',
          'Quantum Mechanics',
          'Thermodynamics',
          'Electromagnetism',
        ],
        status: VerificationStatus.APPROVED,
        totalEarnings: 8900.5,
        availableBalance: 8900.5,
        savedBankName: 'Awash Bank',
        savedAccountName: 'Selam Tesfaye',
        savedAccountNumber: 'AW-456789123',
      },
    }),
    prisma.teacherProfile.create({
      data: {
        userId: teachers[2].id,
        headline: 'Software Engineer & CS Instructor',
        bio: 'Full-stack developer with 8+ years of experience. Teaching programming since 2018.',
        expertise: [
          'JavaScript',
          'Python',
          'Web Development',
          'Data Structures',
          'Algorithms',
        ],
        status: VerificationStatus.PENDING,
        totalEarnings: 0,
        availableBalance: 0,
        socialLinks: {
          github: 'https://github.com/coderguy',
          twitter: 'https://twitter.com/coderguy',
        },
      },
    }),
  ]);

  // ========== CREATE TEACHER VERIFICATIONS ==========
  console.log('📋 Creating teacher verifications...');

  await Promise.all([
    prisma.teacherVerification.create({
      data: {
        teacherId: teacherProfiles[0].id,
        documentUrl: '/uploads/verifications/degree_certificate.pdf',
        documentType: 'degree_certificate',
        status: VerificationStatus.APPROVED,
        adminNotes: 'PhD certificate verified. Approved.',
        reviewedAt: new Date(),
        reviewedBy: admin.id,
      },
    }),
    prisma.teacherVerification.create({
      data: {
        teacherId: teacherProfiles[1].id,
        documentUrl: '/uploads/verifications/teaching_certificate.pdf',
        documentType: 'teaching_certificate',
        status: VerificationStatus.APPROVED,
        adminNotes: 'Teaching license verified. Approved.',
        reviewedAt: new Date(),
        reviewedBy: admin.id,
      },
    }),
    prisma.teacherVerification.create({
      data: {
        teacherId: teacherProfiles[2].id,
        documentUrl: '/uploads/verifications/id_card.pdf',
        documentType: 'id_card',
        status: VerificationStatus.PENDING,
        adminNotes: 'Waiting for additional documents',
      },
    }),
  ]);

  // ========== CREATE CATEGORIES ==========
  console.log('📚 Creating categories...');

  // High School Categories
  const highSchoolMath = await prisma.category.create({
    data: {
      name: 'High School Mathematics',
      slug: 'high-school-mathematics',
      level: 1,
    },
  });

  const highSchoolPhysics = await prisma.category.create({
    data: {
      name: 'High School Physics',
      slug: 'high-school-physics',
      level: 1,
    },
  });

  // University Categories
  const universityMath = await prisma.category.create({
    data: {
      name: 'University Mathematics',
      slug: 'university-mathematics',
      level: 2,
    },
  });

  const universityPhysics = await prisma.category.create({
    data: {
      name: 'University Physics',
      slug: 'university-physics',
      level: 2,
    },
  });

  const computerScience = await prisma.category.create({
    data: {
      name: 'Computer Science',
      slug: 'computer-science',
      level: 2,
    },
  });

  // Subcategories
  await prisma.category.create({
    data: {
      name: 'Calculus',
      slug: 'calculus',
      parentId: universityMath.id,
      level: 3,
    },
  });

  await prisma.category.create({
    data: {
      name: 'Algebra',
      slug: 'algebra',
      parentId: universityMath.id,
      level: 3,
    },
  });

  await prisma.category.create({
    data: {
      name: 'Programming',
      slug: 'programming',
      parentId: computerScience.id,
      level: 3,
    },
  });

  // ========== CREATE COURSES ==========
  console.log('📖 Creating courses...');

  // Course 1: Introduction to Calculus (Paid)
  const calculusCourse = await prisma.course.create({
    data: {
      teacherId: teacherProfiles[0].id,
      categoryId: universityMath.id,
      title: 'Introduction to Calculus',
      slug: 'introduction-to-calculus',
      description:
        'Master the fundamentals of calculus including limits, derivatives, and integrals. Perfect for university freshmen and anyone starting their calculus journey.',
      shortDescription: 'Learn calculus from scratch with practical examples',
      thumbnailUrl: '/uploads/courses/calculus-thumbnail.jpg',
      previewVideoUrl: '/uploads/courses/calculus-preview.mp4',
      price: 299.99,
      educationalLevel: 'university',
      gradeLevel: 'freshman',
      status: CourseStatus.PUBLISHED,
      totalRating: 4.7,
      totalReviews: 125,
      totalEnrollments: 350,
      totalHours: 15.5,
      totalLessons: 24,
      requirements: ['Basic Algebra', 'Trigonometry Fundamentals'],
      learningOutcomes: [
        'Understand limits and continuity',
        'Master differentiation techniques',
        'Apply integration methods',
        'Solve real-world calculus problems',
      ],
      publishedAt: new Date('2024-01-15'),
    },
  });

  // Course 2: High School Physics (Free)
  const physicsCourse = await prisma.course.create({
    data: {
      teacherId: teacherProfiles[1].id,
      categoryId: highSchoolPhysics.id,
      title: 'High School Physics Complete Course',
      slug: 'high-school-physics-complete',
      description:
        'Comprehensive physics course covering all topics required for Ethiopian high school curriculum and university entrance exams.',
      shortDescription: 'Complete physics curriculum for high school students',
      thumbnailUrl: '/uploads/courses/physics-thumbnail.jpg',
      previewVideoUrl: '/uploads/courses/physics-preview.mp4',
      price: 0,
      educationalLevel: 'high_school',
      gradeLevel: '12',
      status: CourseStatus.PUBLISHED,
      totalRating: 4.5,
      totalReviews: 89,
      totalEnrollments: 520,
      totalHours: 20,
      totalLessons: 30,
      requirements: ['Basic Mathematics', 'Willingness to learn'],
      learningOutcomes: [
        'Understand fundamental physics concepts',
        'Solve physics problems systematically',
        'Prepare for university entrance exams',
        'Apply physics in real-world situations',
      ],
      publishedAt: new Date('2024-01-10'),
    },
  });

  // Course 3: Python Programming (Paid)
  const pythonCourse = await prisma.course.create({
    data: {
      teacherId: teacherProfiles[2].id,
      categoryId: computerScience.id,
      title: 'Python Programming for Beginners',
      slug: 'python-programming-beginners',
      description:
        'Learn Python from scratch. Build real-world applications and start your programming career with this comprehensive course.',
      shortDescription: 'Start your programming journey with Python',
      thumbnailUrl: '/uploads/courses/python-thumbnail.jpg',
      previewVideoUrl: '/uploads/courses/python-preview.mp4',
      price: 199.99,
      educationalLevel: 'university',
      status: CourseStatus.PENDING_REVIEW,
      totalRating: 4.8,
      totalReviews: 45,
      totalEnrollments: 180,
      totalHours: 12,
      totalLessons: 18,
      requirements: [
        'No prior programming experience required',
        'Basic computer skills',
      ],
      learningOutcomes: [
        'Write Python programs confidently',
        'Understand programming fundamentals',
        'Build simple applications',
        'Prepare for advanced programming courses',
      ],
    },
  });

  // ========== CREATE COURSE SECTIONS ==========
  console.log('📑 Creating course sections...');

  // Calculus Course Sections
  const calculusSections = await Promise.all([
    prisma.section.create({
      data: {
        courseId: calculusCourse.id,
        title: 'Introduction and Limits',
        description:
          'Understanding the basics of calculus and the concept of limits',
        order: 1,
      },
    }),
    prisma.section.create({
      data: {
        courseId: calculusCourse.id,
        title: 'Differentiation',
        description: 'Learning how to find derivatives and their applications',
        order: 2,
      },
    }),
    prisma.section.create({
      data: {
        courseId: calculusCourse.id,
        title: 'Integration',
        description: 'Mastering integration techniques and applications',
        order: 3,
      },
    }),
  ]);

  // Physics Course Sections
  const physicsSections = await Promise.all([
    prisma.section.create({
      data: {
        courseId: physicsCourse.id,
        title: 'Mechanics',
        description: 'Study of motion, forces, and energy',
        order: 1,
      },
    }),
    prisma.section.create({
      data: {
        courseId: physicsCourse.id,
        title: 'Thermodynamics',
        description: 'Heat, temperature, and energy transfer',
        order: 2,
      },
    }),
    prisma.section.create({
      data: {
        courseId: physicsCourse.id,
        title: 'Electromagnetism',
        description: 'Electricity, magnetism, and their relationship',
        order: 3,
      },
    }),
  ]);

  // ========== CREATE LESSONS ==========
  console.log('📝 Creating lessons...');

  // Calculus Lessons
  const calculusLessons = await Promise.all([
    // Section 1 Lessons
    prisma.lesson.create({
      data: {
        sectionId: calculusSections[0].id,
        title: 'What is Calculus?',
        description: 'Introduction to calculus and its importance',
        article:
          '<h1>What is Calculus?</h1><p>Calculus is the mathematical study of continuous change...</p>',
        duration: 900, // 15 minutes
        order: 1,
        isFree: true,
      },
    }),
    prisma.lesson.create({
      data: {
        sectionId: calculusSections[0].id,
        title: 'Understanding Limits',
        description: 'The concept of limits in calculus',
        videoUrl: '/uploads/lessons/limits-video.mp4',
        duration: 1800, // 30 minutes
        order: 2,
        isFree: false,
      },
    }),
    prisma.lesson.create({
      data: {
        sectionId: calculusSections[0].id,
        title: 'Continuity of Functions',
        description: 'When is a function continuous?',
        article:
          '<h1>Continuity of Functions</h1><p>A function is continuous if...</p>',
        duration: 1200, // 20 minutes
        order: 3,
        isFree: false,
      },
    }),

    // Section 2 Lessons
    prisma.lesson.create({
      data: {
        sectionId: calculusSections[1].id,
        title: 'Introduction to Derivatives',
        description: 'What are derivatives and why are they important?',
        videoUrl: '/uploads/lessons/derivatives-intro.mp4',
        duration: 1500, // 25 minutes
        order: 1,
        isFree: false,
      },
    }),
    prisma.lesson.create({
      data: {
        sectionId: calculusSections[1].id,
        title: 'Power Rule and Basic Derivatives',
        description: 'Learning the power rule for differentiation',
        article: '<h1>Power Rule</h1><p>The power rule states that...</p>',
        duration: 1800, // 30 minutes
        order: 2,
        isFree: false,
      },
    }),
  ]);

  // Physics Lessons
  const physicsLessons = await Promise.all([
    prisma.lesson.create({
      data: {
        sectionId: physicsSections[0].id,
        title: "Newton's Laws of Motion",
        description: 'Understanding the three laws that govern motion',
        videoUrl: '/uploads/lessons/newtons-laws.mp4',
        duration: 2400, // 40 minutes
        order: 1,
        isFree: true,
      },
    }),
    prisma.lesson.create({
      data: {
        sectionId: physicsSections[0].id,
        title: 'Work and Energy',
        description: 'The relationship between work, energy, and power',
        article:
          '<h1>Work and Energy</h1><p>Work is done when a force moves an object...</p>',
        duration: 1800, // 30 minutes
        order: 2,
        isFree: true,
      },
    }),
    prisma.lesson.create({
      data: {
        sectionId: physicsSections[1].id,
        title: 'Introduction to Thermodynamics',
        description:
          'Understanding heat, temperature, and the laws of thermodynamics',
        article:
          '<h1>Introduction to Thermodynamics</h1><p>Thermodynamics is the branch of physics that deals with the relationships between heat and other forms of energy. In particular, it describes how thermal energy is converted to and from other forms of energy and how it affects matter. The fundamental principles of thermodynamics are expressed in four laws.</p><p>The Zeroth Law of Thermodynamics states that if two thermodynamic systems are each in thermal equilibrium with a third system, then they are in thermal equilibrium with each other. This law provides the basis for the measurement of temperature.</p><p>The First Law of Thermodynamics, also known as the Law of Conservation of Energy, states that energy cannot be created or destroyed in an isolated system. It can only change forms. The change in the internal energy of a closed system is equal to the amount of heat supplied to the system, minus the amount of work done by the system on its surroundings.</p><p>The Second Law of Thermodynamics states that the total entropy of an isolated system can never decrease over time, and is constant if and only if all processes are reversible. Isolated systems spontaneously evolve towards thermodynamic equilibrium, the state with maximum entropy.</p><p>The Third Law of Thermodynamics states that the entropy of a system approaches a constant value as its temperature approaches absolute zero. With the exception of non-crystalline solids (glasses) the entropy of a system at absolute zero is typically close to zero.</p>',
        duration: 2400, // 40 minutes
        order: 1,
        isFree: true,
      },
    }),
  ]);

  // ========== CREATE LESSON RESOURCES ==========
  console.log('📎 Creating lesson resources...');

  await Promise.all([
    prisma.lessonResource.create({
      data: {
        lessonId: calculusLessons[0].id,
        title: 'Calculus Basics PDF',
        fileUrl: '/uploads/resources/calculus-basics.pdf',
        fileType: 'pdf',
        fileSize: 2048000, // 2MB
      },
    }),
    prisma.lessonResource.create({
      data: {
        lessonId: physicsLessons[0].id,
        title: "Newton's Laws Practice Problems",
        fileUrl: '/uploads/resources/newton-practice.pdf',
        fileType: 'pdf',
        fileSize: 1536000, // 1.5MB
      },
    }),
  ]);

  // ========== CREATE QUIZZES ==========
  console.log('❓ Creating quizzes...');

  const calculusQuiz = await prisma.quiz.create({
    data: {
      sectionId: calculusSections[0].id, // Limits section
      title: 'Limits Quiz',
      description: 'Test your understanding of limits in calculus',
      timeLimit: 30, // 30 minutes
      passScore: 70,
      isPublished: true,
    },
  });

  const physicsQuiz = await prisma.quiz.create({
    data: {
      sectionId: physicsSections[0].id, // Newton's Laws section
      title: "Newton's Laws Quiz",
      description: "Test your knowledge of Newton's Laws of Motion",
      timeLimit: 20, // 20 minutes
      passScore: 75,
      isPublished: true,
    },
  });

  // ========== CREATE QUESTIONS & CHOICES ==========
  console.log('💭 Creating quiz questions...');

  // Get choices for later use in quiz attempts
  let correctChoiceIds: string[] = [];

  // Calculus Questions
  const calculusQuestions = await Promise.all([
    prisma.question.create({
      data: {
        quizId: calculusQuiz.id,
        question: 'What is the limit of f(x) = x² as x approaches 2?',
        type: QuestionType.MULTIPLE_CHOICE,
        explanation: 'Direct substitution gives 2² = 4',
        order: 1,
        choices: {
          create: [
            { text: '2', isCorrect: false, order: 1 },
            { text: '4', isCorrect: true, order: 2 },
            { text: '8', isCorrect: false, order: 3 },
            { text: '16', isCorrect: false, order: 4 },
          ],
        },
      },
    }),
    prisma.question.create({
      data: {
        quizId: calculusQuiz.id,
        question: 'The limit of sin(x)/x as x approaches 0 is:',
        type: QuestionType.MULTIPLE_CHOICE,
        explanation: 'This is a fundamental limit in calculus',
        order: 2,
        choices: {
          create: [
            { text: '0', isCorrect: false, order: 1 },
            { text: '1', isCorrect: true, order: 2 },
            { text: '∞', isCorrect: false, order: 3 },
            { text: 'Undefined', isCorrect: false, order: 4 },
          ],
        },
      },
    }),
  ]);

  // Physics Questions
  const physicsQuestions = await Promise.all([
    prisma.question.create({
      data: {
        quizId: physicsQuiz.id,
        question: "Newton's First Law is also known as:",
        type: QuestionType.MULTIPLE_CHOICE,
        explanation:
          'The law of inertia states that an object at rest stays at rest',
        order: 1,
        choices: {
          create: [
            { text: 'Law of Acceleration', isCorrect: false, order: 1 },
            { text: 'Law of Inertia', isCorrect: true, order: 2 },
            { text: 'Law of Action-Reaction', isCorrect: false, order: 3 },
            { text: 'Law of Gravity', isCorrect: false, order: 4 },
          ],
        },
      },
    }),
    prisma.question.create({
      data: {
        quizId: physicsQuiz.id,
        question: "F = ma represents which Newton's Law?",
        type: QuestionType.MULTIPLE_CHOICE,
        explanation: "F = ma is Newton's Second Law of Motion",
        order: 2,
        choices: {
          create: [
            { text: 'First Law', isCorrect: false, order: 1 },
            { text: 'Second Law', isCorrect: true, order: 2 },
            { text: 'Third Law', isCorrect: false, order: 3 },
            {
              text: 'Law of Universal Gravitation',
              isCorrect: false,
              order: 4,
            },
          ],
        },
      },
    }),
  ]);

  // Get correct choice IDs for quiz attempts
  for (const question of physicsQuestions) {
    const choices = await prisma.choice.findMany({
      where: { questionId: question.id, isCorrect: true },
    });
    if (choices.length > 0) {
      correctChoiceIds.push(choices[0].id);
    }
  }

  // ========== CREATE ENROLLMENTS ==========
  console.log('🎓 Creating enrollments...');

  // Student 1 enrolls in Calculus (paid)
  const enrollment1 = await prisma.enrollment.create({
    data: {
      studentId: students[0].id,
      courseId: calculusCourse.id,
      progress: 25,
      status: 'active',
    },
  });

  // Student 1 enrolls in Physics (free)
  const enrollment2 = await prisma.enrollment.create({
    data: {
      studentId: students[0].id,
      courseId: physicsCourse.id,
      progress: 60,
      status: 'active',
    },
  });

  // Student 2 enrolls in Calculus
  const enrollment3 = await prisma.enrollment.create({
    data: {
      studentId: students[1].id,
      courseId: calculusCourse.id,
      progress: 10,
      status: 'active',
    },
  });

  // Student 3 enrolls in Physics
  const enrollment4 = await prisma.enrollment.create({
    data: {
      studentId: students[2].id,
      courseId: physicsCourse.id,
      progress: 80,
      status: 'active',
    },
  });

  // ========== CREATE PAYMENTS ==========
  console.log('💰 Creating payments...');

  // Create payment for enrollment 1 (Calculus course)
  const payment = await prisma.payment.create({
    data: {
      enrollmentId: enrollment1.id,
      amount: 299.99,
      commissionRate: 15.0,
      platformFee: 44.9985,
      teacherEarning: 254.9915,
      chapaTxRef: 'chapa_tx_123456789',
      status: PaymentStatus.COMPLETED,
      currency: 'ETB',
      paidAt: new Date('2024-01-20'),
    },
  });

  // Update enrollment with paymentId
  await prisma.enrollment.update({
    where: { id: enrollment1.id },
    data: {
      paymentId: payment.id,
    },
  });

  // ========== CREATE LESSON PROGRESS ==========
  console.log('📊 Creating lesson progress...');

  await Promise.all([
    // Calculus course progress for student 1
    prisma.lessonProgress.create({
      data: {
        enrollmentId: enrollment1.id,
        lessonId: calculusLessons[0].id,
        status: ProgressStatus.COMPLETED,
        watchedDuration: 900,
        completedAt: new Date('2024-01-21'),
      },
    }),
    prisma.lessonProgress.create({
      data: {
        enrollmentId: enrollment1.id,
        lessonId: calculusLessons[1].id,
        status: ProgressStatus.IN_PROGRESS,
        watchedDuration: 600,
      },
    }),

    // Physics course progress for student 1
    prisma.lessonProgress.create({
      data: {
        enrollmentId: enrollment2.id,
        lessonId: physicsLessons[0].id,
        status: ProgressStatus.COMPLETED,
        watchedDuration: 2400,
        completedAt: new Date('2024-01-19'),
      },
    }),
    prisma.lessonProgress.create({
      data: {
        enrollmentId: enrollment2.id,
        lessonId: physicsLessons[1].id,
        status: ProgressStatus.IN_PROGRESS,
        watchedDuration: 900,
      },
    }),

    // Physics course progress for student 3
    prisma.lessonProgress.create({
      data: {
        enrollmentId: enrollment4.id,
        lessonId: physicsLessons[0].id,
        status: ProgressStatus.COMPLETED,
        watchedDuration: 2400,
        completedAt: new Date('2024-01-18'),
      },
    }),
  ]);

  // ========== CREATE QUIZ ATTEMPTS ==========
  console.log('📝 Creating quiz attempts...');

  const quizAttempt = await prisma.quizAttempt.create({
    data: {
      studentId: students[0].id,
      quizId: physicsQuiz.id,
      score: 8,
      status: QuizAttemptStatus.COMPLETED,
      totalQuestions: 10,
      correctAnswers: 8,
      percentage: 80,
      timeSpent: 600, // 10 minutes
      completedAt: new Date('2024-01-22'),
    },
  });

  // Create student answers for the quiz attempt
  if (correctChoiceIds.length > 0) {
    await prisma.studentAnswer.create({
      data: {
        attemptId: quizAttempt.id,
        questionId: physicsQuestions[0].id,
        selectedChoiceId: correctChoiceIds[0],
        isCorrect: true,
      },
    });

    await prisma.studentAnswer.create({
      data: {
        attemptId: quizAttempt.id,
        questionId: physicsQuestions[1].id,
        selectedChoiceId: correctChoiceIds[1] || correctChoiceIds[0],
        isCorrect: true,
      },
    });
  }

  // ========== CREATE RATINGS ==========
  console.log('⭐ Creating ratings...');

  await Promise.all([
    prisma.rating.create({
      data: {
        courseId: calculusCourse.id,
        studentId: students[0].id,
        ratingValue: 5,
        comment:
          'Excellent course! The instructor explains complex concepts in a simple way.',
        isVerified: true,
      },
    }),
    prisma.rating.create({
      data: {
        courseId: physicsCourse.id,
        studentId: students[2].id,
        ratingValue: 4,
        comment: 'Great free course. Helped me prepare for my exams.',
        isVerified: true,
      },
    }),
    prisma.rating.create({
      data: {
        courseId: calculusCourse.id,
        studentId: students[1].id,
        ratingValue: 5,
        comment: 'Best calculus course I have taken. Worth every penny!',
        isVerified: true,
      },
    }),
  ]);

  // ========== CREATE NOTIFICATIONS ==========
  console.log('🔔 Creating notifications...');

  await Promise.all([
    // Teacher approval notification
    prisma.notification.create({
      data: {
        userId: teachers[0].id,
        title: 'Teacher Verification Approved',
        message:
          'Your teacher verification has been approved. You can now create and publish courses.',
        type: NotificationType.VERIFICATION,
        isRead: true,
      },
    }),
    // Course enrollment notification
    prisma.notification.create({
      data: {
        userId: teachers[0].id,
        title: 'New Student Enrollment',
        message:
          'Mikias Girma has enrolled in your "Introduction to Calculus" course.',
        type: NotificationType.ENROLLMENT,
        isRead: false,
      },
    }),
    // Payment notification for student
    prisma.notification.create({
      data: {
        userId: students[0].id,
        title: 'Payment Successful',
        message:
          'Your payment for "Introduction to Calculus" has been processed successfully.',
        type: NotificationType.PAYMENT,
        isRead: true,
      },
    }),
    // System notification for all users
    prisma.notification.create({
      data: {
        userId: students[1].id,
        title: 'Welcome to Ethio-Study!',
        message:
          'We are excited to have you join our learning community. Start exploring courses today!',
        type: NotificationType.SYSTEM,
        isRead: false,
      },
    }),
  ]);

  // ========== CREATE LESSON NOTES ==========
  console.log('📝 Creating lesson notes...');

  await Promise.all([
    // Student 1 notes on Calculus Lesson 1
    prisma.lessonNote.create({
      data: {
        content: 'This definition of limits is crucial. Remember to review it.',
        timestamp: 120, // 2 minutes in
        lessonId: calculusLessons[0].id,
        studentId: students[0].id,
      },
    }),
    prisma.lessonNote.create({
      data: {
        content:
          'Differentiation rules: Power rule, Product rule, Quotient rule.',
        timestamp: 450, // 7.5 minutes in
        lessonId: calculusLessons[0].id, // Note on same lesson
        studentId: students[0].id,
      },
    }),

    // Student 1 notes on Calculus Lesson 2
    prisma.lessonNote.create({
      data: {
        content:
          'Need to practice more limit problems with trigonometric functions.',
        timestamp: 300, // 5 minutes in
        lessonId: calculusLessons[1].id,
        studentId: students[0].id,
      },
    }),

    // Student 3 notes on Physics Lesson 1
    prisma.lessonNote.create({
      data: {
        content:
          "Newton's First Law: Inertia. Objects resist changes in motion.",
        timestamp: 60, // 1 minute in
        lessonId: physicsLessons[0].id,
        studentId: students[2].id,
      },
    }),
  ]);

  // ========== CREATE Q&A ==========
  console.log('��� Creating Q&A...');
  const sampleQuestion = await prisma.lessonQuestion.create({
    data: {
      title: 'How do I handle Next.js layouts?',
      content:
        "I'm confused about when to use client vs server components in layouts.",
      lessonId: calculusLessons[0].id,
      courseId: calculusCourse.id,
      authorId: students[0].id,
      upvotes: 1,
      voters: [students[1].id],
    },
  });

  const sampleAnswer = await prisma.lessonAnswer.create({
    data: {
      content:
        'Layouts preserve state and do not re-render on navigation. Use server components mostly.',
      questionId: sampleQuestion.id,
      authorId: teachers[0].id,
      upvotes: 2,
      voters: [students[0].id, students[1].id],
    },
  });

  await prisma.lessonAnswer.create({
    data: {
      content: 'Thanks for clarifying!',
      questionId: sampleQuestion.id,
      authorId: students[0].id,
      parentAnswerId: sampleAnswer.id,
    },
  });

  // ========== ADD WISHLISTS ==========
  console.log('⭐ Adding courses to wishlists...');

  await prisma.user.update({
    where: { id: students[0].id },
    data: {
      wishlist: {
        connect: [{ id: pythonCourse.id }, { id: calculusCourse.id }],
      },
    },
  });

  await prisma.user.update({
    where: { id: students[1].id },
    data: {
      wishlist: {
        connect: [{ id: physicsCourse.id }],
      },
    },
  });

  // ========== CREATE PAYOUT REQUESTS ==========
  console.log('💸 Creating payout requests...');

  await prisma.payoutRequest.create({
    data: {
      teacherId: teacherProfiles[0].id,
      amount: 4000,
      status: 'PAID',
      bankName: 'Commercial Bank of Ethiopia',
      accountName: 'Alemayehu Kebede',
      accountNumber: '1000123456789',
      transactionRef: 'CHAPA-12398188188',
      requestedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
      processedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000), // 6 days ago
    },
  });

  await prisma.payoutRequest.create({
    data: {
      teacherId: teacherProfiles[0].id,
      amount: 1500,
      status: 'PENDING',
      bankName: 'Bank of Abyssinia',
      accountName: 'Alemayehu Kebede',
      accountNumber: 'BOA-123456',
    },
  });

  console.log('✅ Database seeding completed successfully!');
  console.log('\n📊 Seed Summary:');
  console.log(
    `   👥 Users: ${await prisma.user.count()} (1 Admin, 3 Teachers, 5 Students)`,
  );
  console.log(`   👨‍🏫 Teacher Profiles: ${await prisma.teacherProfile.count()}`);
  console.log(
    `   📚 Courses: ${await prisma.course.count()} (2 Published, 1 Pending)`,
  );
  console.log(`   📖 Sections: ${await prisma.section.count()}`);
  console.log(`   📝 Lessons: ${await prisma.lesson.count()}`);
  console.log(`   🎓 Enrollments: ${await prisma.enrollment.count()}`);
  console.log(`   ❓ Quizzes: ${await prisma.quiz.count()}`);
  console.log(`   ⭐ Ratings: ${await prisma.rating.count()}`);
  console.log(`   💰 Payments: ${await prisma.payment.count()}`);
  console.log(`   🔔 Notifications: ${await prisma.notification.count()}`);
  console.log(`   📊 Lesson Progress: ${await prisma.lessonProgress.count()}`);
  console.log(`   🎯 Quiz Attempts: ${await prisma.quizAttempt.count()}`);
  console.log(`   📝 Lesson Notes: ${await prisma.lessonNote.count()}`);
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
