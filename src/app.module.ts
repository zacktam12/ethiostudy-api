import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { TeachersModule } from './teachers/teachers.module';
import { UserThrottlerGuard } from './common/guards/user-throttler.guard';
import { CategoriesModule } from './categories/categories.module';
import { CoursesModule } from './courses/courses.module';
import { LessonsModule } from './lessons/lessons.module';
// import { SectionModule } from './section/section.module';
import { SectionsModule } from './sections/sections.module';
import { FileModule } from './file/file.module';
import { ReviewCourseModule } from './publishcourse/reviewcourse.module';
import { EnrollmentModule } from './enrollment/enrollment.module';
import { PaymentsModule } from './payments/payments.module';
import { ProgressModule } from './progress/progress.module';
import { QuizModule } from './quiz/quiz.module';
import { QuizeAttemptModule } from './quize-attempt/quize-attempt.module';
import { CertificateModule } from './certificate/certificate.module';
import { AiModule } from './ai/ai.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { RatingsModule } from './ratings/ratings.module';
import { AdminModule } from './admin/admin.module';
import { SearchModule } from './search/search.module';
import { NotificationsModule } from './notifications/notifications.module';
import { LessonNotesModule } from './lesson-notes/lesson-notes.module';
import { QnaModule } from './qna/qna.module';
import { PayoutsModule } from './payouts/payouts.module';
import { CartModule } from './cart/cart.module';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),
    PrismaModule,
    AuthModule,
    UsersModule,
    TeachersModule,
    CategoriesModule,
    CoursesModule,
    LessonsModule,
    SectionsModule,
    FileModule,
    ReviewCourseModule,
    EnrollmentModule,
    PaymentsModule,
    ProgressModule,
    QuizModule,
    QuizeAttemptModule,
    CertificateModule,
    AiModule,
    AnalyticsModule,
    RatingsModule,
    AdminModule,
    SearchModule,
    NotificationsModule,
    LessonNotesModule,
    QnaModule,
    PayoutsModule,
    CartModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: UserThrottlerGuard,
    },
  ],
})
export class AppModule {}
