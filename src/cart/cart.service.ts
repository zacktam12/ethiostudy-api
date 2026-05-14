import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FileService } from '../file/file.service';

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fileService: FileService,
  ) {}

  async getCart(userId: string) {
    const cartItems = await this.prisma.cartItem.findMany({
      where: { userId },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            slug: true,
            price: true,
            discountPrice: true,
            thumbnailUrl: true,
            teacher: {
              select: {
                user: {
                  select: { firstName: true, lastName: true },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    let totalOriginalPrice = 0;
    let totalPrice = 0;

    const formattedItems = cartItems.map((item) => {
      const originalPrice = item.course.price || 0;
      const currentPrice =
        item.course.discountPrice && item.course.discountPrice > 0
          ? item.course.discountPrice
          : originalPrice;

      totalOriginalPrice += originalPrice;
      totalPrice += currentPrice;

      return {
        cartItemId: item.id,
        courseId: item.course.id,
        title: item.course.title,
        slug: item.course.slug,
        originalPrice,
        price: currentPrice,
        thumbnailUrl: this.fileService.resolveUrl(item.course.thumbnailUrl),
        teacherName: item.course.teacher
          ? `${item.course.teacher.user.firstName} ${item.course.teacher.user.lastName}`
          : 'Unknown',
      };
    });

    return {
      success: true,
      data: {
        items: formattedItems,
        totalItems: formattedItems.length,
        totalOriginalPrice,
        totalPrice,
        savings: totalOriginalPrice - totalPrice,
      },
    };
  }

  async addToCart(userId: string, courseId: string) {
    // 1. Check if course exists and is published
    const course = await this.prisma.course.findUnique({
      where: { id: courseId, status: 'PUBLISHED' },
    });

    if (!course) {
      throw new NotFoundException(
        'Course not found or not available for purchase',
      );
    }

    // 2. Check if student already has an active enrollment
    // We allow pending_payment enrollments (from failed/abandoned payment attempts) to be re-added
    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: { studentId: userId, courseId },
      },
    });

    if (enrollment && enrollment.status === 'active') {
      throw new BadRequestException('You are already enrolled in this course');
    }

    // 3. Add to cart (upsert to handle if it already exists without erroring)
    await this.prisma.cartItem.upsert({
      where: {
        userId_courseId: { userId, courseId },
      },
      update: {}, // Do nothing if it exists
      create: {
        userId,
        courseId,
      },
    });

    return {
      success: true,
      message: 'Course added to cart successfully',
    };
  }

  async removeFromCart(userId: string, courseId: string) {
    try {
      await this.prisma.cartItem.delete({
        where: {
          userId_courseId: { userId, courseId },
        },
      });
    } catch (error) {
      // Ignored if it doesn't exist
    }

    return {
      success: true,
      message: 'Course removed from cart',
    };
  }

  async clearCart(userId: string) {
    await this.prisma.cartItem.deleteMany({
      where: { userId },
    });

    return {
      success: true,
      message: 'Cart cleared',
    };
  }
}
