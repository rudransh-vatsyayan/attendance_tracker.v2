import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Subject } from '../db/db';
import { generateClassTimeline, getSubjectMargins } from '../utils/engine';
import { useMemo } from 'react';
import { format, isAfter, startOfDay } from 'date-fns';
import { Clock, AlertTriangle } from 'lucide-react';

interface FutureClassInstance {
  date: string;
  time: string;
  subject: Subject;
  affordableMisses: number;
  isCritical: boolean;
  isImpossible: boolean;
}

export function UpcomingSchedule() {
  const activeSemester = useLiveQuery(() => db.semesters.filter(s => s.isActive).first(), []);
  const subjects = useLiveQuery(() => activeSemester?.id ? db.subjects.where('semesterId').equals(activeSemester.id).toArray() : [], [activeSemester?.id]);
  const allSchedules = useLiveQuery(() => db.schedules.toArray(), []);
  const allHolidays = useLiveQuery(() => db.holidays.toArray(), []);
  const allAttendance = useLiveQuery(() => db.attendance.toArray(), []);

  const upcomingClasses = useMemo(() => {
    if (!activeSemester || !subjects || !allSchedules || !allHolidays || !allAttendance) return [];

    const today = startOfDay(new Date());
    const flattened: FutureClassInstance[] = [];

    // Calculate margins for each subject first
    subjects.forEach(sub => {
      const subSchedules = allSchedules.filter(s => s.subjectId === sub.id);
      const timeline = generateClassTimeline(
        activeSemester.startDate, 
        activeSemester.endDate, 
        subSchedules, 
        allHolidays, 
        sub.id!
      );

      const timelineConducted = timeline.filter(t => t.isConducted && !t.isCancelled).length;
      const conductedClasses = sub.classesConducted !== undefined ? sub.classesConducted : timelineConducted;
      const futureClasses = timeline.filter(t => !t.isConducted && !t.isCancelled).length;

      const subAttendance = allAttendance.filter(a => a.subjectId === sub.id && a.status === 'attended').length;
      const attendedCount = sub.classesAttended !== undefined ? sub.classesAttended : subAttendance;

      const margins = getSubjectMargins(attendedCount, conductedClasses, futureClasses, 75);

      // Now extract strictly future uncancelled classes and push them to flattened list
      timeline.forEach(t => {
        if (!t.isConducted && !t.isCancelled) {
          flattened.push({
            date: t.date,
            time: `${t.schedule.startTime} - ${t.schedule.endTime}`,
            subject: sub,
            affordableMisses: margins.affordableMisses,
            isCritical: margins.isCritical,
            isImpossible: margins.isImpossible
          });
        }
      });
    });

    // Sort chronologically by date, then by time
    flattened.sort((a, b) => {
      if (a.date !== b.date) {
        return new Date(a.date).getTime() - new Date(b.date).getTime();
      }
      return a.time.localeCompare(b.time);
    });

    return flattened;
  }, [activeSemester, subjects, allSchedules, allHolidays, allAttendance]);

  if (!activeSemester) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center border border-dashed rounded-xl mt-12 bg-card">
        <h2 className="text-2xl font-bold mb-2">No Active Semester</h2>
        <p className="text-muted-foreground">Please configure and activate a semester first.</p>
      </div>
    );
  }

  // Group by date for rendering
  const groupedDates: { [key: string]: FutureClassInstance[] } = {};
  upcomingClasses.forEach(c => {
    if (!groupedDates[c.date]) groupedDates[c.date] = [];
    groupedDates[c.date].push(c);
  });

  return (
    <div className="p-8 max-w-5xl mx-auto pb-24">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Upcoming Critical Planner</h1>
        <p className="text-muted-foreground mt-2">A timeline of your future classes, mathematically highlighting which ones you absolutely cannot afford to miss.</p>
      </div>

      <div className="space-y-8">
        {Object.entries(groupedDates).length === 0 && (
          <div className="text-center py-16 border border-dashed rounded-xl bg-card">
            <h3 className="text-lg font-semibold mb-2">No Upcoming Classes Found</h3>
            <p className="text-muted-foreground">Ensure your timetable is set and your semester end date hasn't passed.</p>
          </div>
        )}

        {Object.entries(groupedDates).map(([dateStr, classes]) => {
          const d = new Date(dateStr);
          return (
            <div key={dateStr} className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
              <div className="bg-muted/40 p-4 border-b border-border flex items-center justify-between">
                <div className="font-semibold text-lg">{format(d, 'EEEE, MMMM do')}</div>
                <div className="text-sm font-medium text-muted-foreground">{classes.length} Classes</div>
              </div>
              <div className="divide-y divide-border/50">
                {classes.map((c, idx) => (
                  <div key={idx} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors hover:bg-muted/20">
                    <div className="flex items-center gap-4">
                      <div className="w-1.5 h-12 rounded-full" style={{ backgroundColor: c.subject.color }} />
                      <div>
                        <h4 className="text-lg font-bold">{c.subject.name}</h4>
                        <div className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
                          <Clock className="w-3.5 h-3.5" /> {c.time}
                        </div>
                      </div>
                    </div>
                    
                    <div>
                      {c.isImpossible ? (
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-500/10 border border-slate-500/20 text-slate-500 text-sm font-medium">
                          Status: Failed to reach 75%
                        </div>
                      ) : c.isCritical ? (
                        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 text-sm font-bold shadow-sm shadow-red-500/5 animate-pulse">
                          <AlertTriangle className="w-4 h-4" /> CRITICAL: DO NOT MISS
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-muted-foreground">
                          Safe Zone • You can afford to skip {c.affordableMisses} more 
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
