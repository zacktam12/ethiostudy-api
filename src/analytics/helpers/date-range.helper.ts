/* eslint-disable prettier/prettier */
// src/analytics/helpers/date-range.helper.ts
export interface DateRangeResult {
  startDate: Date;
  endDate: Date;
  previousStartDate: Date;
  previousEndDate: Date;
}

export function getDateRangeFromTimeRange(
  timeRange: string,
  customStartDate?: string,
  customEndDate?: string,
): DateRangeResult {
  const now = new Date();
  let startDate: Date;
  let endDate: Date = now;

  // If custom dates are provided, use them
  if (customStartDate && customEndDate) {
    startDate = new Date(customStartDate);
    startDate.setHours(0, 0, 0, 0);
    endDate = new Date(customEndDate);
    endDate.setHours(23, 59, 59, 999);
  } else {
    // Otherwise use timeRange
    switch (timeRange) {
      case '7days':
        startDate = new Date(now);
        startDate.setDate(now.getDate() - 7);
        break;
      case '30days':
        startDate = new Date(now);
        startDate.setDate(now.getDate() - 30);
        break;
      case '90days':
        startDate = new Date(now);
        startDate.setDate(now.getDate() - 90);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      case 'all':
      default:
        // For 'all', we'll use a very old date
        startDate = new Date(2000, 0, 1);
        break;
    }
    startDate.setHours(0, 0, 0, 0);
  }

  // Calculate previous period (same duration before startDate)
  const periodDuration = endDate.getTime() - startDate.getTime();
  const previousStartDate = new Date(startDate.getTime() - periodDuration);
  const previousEndDate = new Date(startDate.getTime());

  return {
    startDate,
    endDate,
    previousStartDate,
    previousEndDate,
  };
}

export function formatDateKey(date: Date): string {
  return date.toISOString().split('T')[0]; // YYYY-MM-DD format
}
