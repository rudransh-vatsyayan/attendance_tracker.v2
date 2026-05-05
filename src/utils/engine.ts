import { eachDayOfInterval, format, isBefore, isSameDay, startOfDay } from 'date-fns';
import { type DayOfWeek, type Schedule, type Holiday } from '../db/db';

interface ClassInstance {
  date: string; // YYYY-MM-DD
  schedule: Schedule;
  isConducted: boolean; // if date <= today
  isCancelled: boolean; // if there is a holiday
}

/**
 * Generates all expected class instances for a subject within a date range.
 */
export function generateClassTimeline(
  startDateStr: string,
  endDateStr: string,
  schedules: Schedule[],
  holidays: Holiday[],
  subjectId: number
): ClassInstance[] {
  const startDate = new Date(startDateStr);
  const endDate = new Date(endDateStr);
  const today = startOfDay(new Date());

  const days = eachDayOfInterval({ start: startDate, end: endDate });
  const timeline: ClassInstance[] = [];

  days.forEach((day) => {
    const originalDayOfWeek = day.getDay() as DayOfWeek;
    const dateStr = format(day, 'yyyy-MM-dd');

    const swapEvent = holidays.find(h => h.date === dateStr && h.type === 'timetable_swap');
    const activeDayOfWeek = swapEvent && swapEvent.followsDayOfWeek !== undefined 
      ? swapEvent.followsDayOfWeek 
      : originalDayOfWeek;

    // Find if there corresponds a schedule today
    const daySchedules = schedules.filter((s) => s.dayOfWeek === activeDayOfWeek);

    daySchedules.forEach((schedule) => {
      // Check for holidays
      const isHoliday = holidays.some((h) => 
        h.date === dateStr && (h.type === 'global' || (h.type === 'subject' && h.subjectId === subjectId))
      );

      // Handle Saturday logic edge cases
      if (activeDayOfWeek === 6 && schedule.isSaturdayOff) {
        return; // skip explicitly off saturdays
      }

      timeline.push({
        date: dateStr,
        schedule,
        isConducted: isBefore(day, today) || isSameDay(day, today),
        isCancelled: isHoliday,
      });
    });
  });

  return timeline;
}

/**
 * Calculates prediction targets (minimum x required) to reach target percentage.
 * Formula: (A + x) / (T + F) >= target%
 * (A + x) >= target * (T + F)
 * A + x >= target*T + target*F
 * x >= target*(T + F) - A
 * But this assumes we attend X out of the next F classes.
 * Wait, the future total classes doesn't change based on X.
 * Total future classes = F. We just need to attend X of them.
 * Total possible future classes = F.
 * If target*(T + F) - A > F, then it's impossible.
 */
export function calculatePrediction(
  attended: number,
  totalConducted: number,
  futureRemaining: number,
  targetPercentage: number // e.g. 75 or 85
) {
  const targetFraction = targetPercentage / 100;
  // If we just look at the target over the entire semester:
  const totalSemesterClasses = totalConducted + futureRemaining;
  const requiredAttended = Math.ceil(targetFraction * totalSemesterClasses);
  
  const additionalRequired = requiredAttended - attended;

  if (additionalRequired <= 0) {
    return { required: 0, status: 'safe', possible: true };
  }

  if (additionalRequired > futureRemaining) {
    return { required: additionalRequired, status: 'impossible', possible: false };
  }

  return {
    required: additionalRequired, 
    status: (attended / totalConducted) >= targetFraction ? 'safe' : 'at-risk', 
    possible: true 
  };
}

/**
 * Calculates Affordable Misses for a subject based on a target percentage.
 */
export function getSubjectMargins(
  attended: number,
  totalConducted: number,
  futureRemaining: number,
  targetPercentage: number // e.g. 75
) {
  const targetFraction = targetPercentage / 100;
  const totalSemesterClasses = totalConducted + futureRemaining;
  const targetAttended = Math.ceil(targetFraction * totalSemesterClasses);
  
  const requiredFutureAttendance = Math.max(0, targetAttended - attended);
  const affordableMisses = futureRemaining - requiredFutureAttendance;

  return {
    requiredFutureAttendance,
    affordableMisses,
    isCritical: affordableMisses <= 0,
    isImpossible: affordableMisses < 0 && futureRemaining === 0 // meaning can't hit it ever
  };
}
