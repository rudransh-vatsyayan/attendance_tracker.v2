import { useLiveQuery } from 'dexie-react-hooks';
import { db, type DayOfWeek } from '../db/db';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useState, useMemo } from 'react';
import { ArrowLeft, Clock, Plus, Trash2 } from 'lucide-react';
import { generateClassTimeline, calculatePrediction } from '../utils/engine';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function SubjectDetail() {
  const { id } = useParams<{ id: string }>();
  const subjectId = Number(id);
  const navigate = useNavigate();

  const subject = useLiveQuery(() => db.subjects.get(subjectId), [subjectId]);
  const semester = useLiveQuery(() => subject ? db.semesters.get(subject.semesterId) : undefined, [subject]);
  const schedules = useLiveQuery(() => db.schedules.where('subjectId').equals(subjectId).toArray(), [subjectId]);
  const holidays = useLiveQuery(() => db.holidays.toArray(), []);
  const allAttendance = useLiveQuery(() => db.attendance.where('subjectId').equals(subjectId).toArray(), [subjectId]);

  // Add schedule state
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>(1);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');

  const [manualAttendedInput, setManualAttendedInput] = useState<string>('');
  const [manualConductedInput, setManualConductedInput] = useState<string>('');

  // Update input when subject loads if available
  useMemo(() => {
    if (subject && subject.classesAttended !== undefined && manualAttendedInput === '') {
      setManualAttendedInput(subject.classesAttended.toString());
    }
    if (subject && subject.classesConducted !== undefined && manualConductedInput === '') {
      setManualConductedInput(subject.classesConducted.toString());
    }
  }, [subject]);

  const handleUpdateAttended = async (value: string) => {
    setManualAttendedInput(value);
    const num = parseInt(value);
    if (!isNaN(num)) {
      await db.subjects.update(subjectId, { classesAttended: num });
    } else {
      await db.subjects.update(subjectId, { classesAttended: undefined });
    }
  };

  const handleUpdateConducted = async (value: string) => {
    setManualConductedInput(value);
    const num = parseInt(value);
    if (!isNaN(num)) {
      await db.subjects.update(subjectId, { classesConducted: num });
    } else {
      await db.subjects.update(subjectId, { classesConducted: undefined });
    }
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    await db.schedules.add({
      subjectId,
      dayOfWeek,
      startTime,
      endTime,
    });
  };

  const handleDeleteSubject = async () => {
    if (confirm('Are you sure you want to delete this subject? All associated timetable entries will be lost.')) {
      await db.schedules.where('subjectId').equals(subjectId).delete();
      await db.attendance.where('subjectId').equals(subjectId).delete();
      await db.subjects.delete(subjectId);
      navigate('/subjects');
    }
  };

  const timeline = useMemo(() => {
    if (!semester || !schedules || !holidays) return null;
    return generateClassTimeline(semester.startDate, semester.endDate, schedules, holidays, subjectId);
  }, [semester, schedules, holidays, subjectId]);

  if (!subject) return <div className="p-8">Loading...</div>;

  // Calculations
  const timelineConducted = timeline?.filter(t => t.isConducted && !t.isCancelled).length || 0;
  const conductedClasses = subject?.classesConducted !== undefined ? subject.classesConducted : timelineConducted;
  const futureClasses = timeline?.filter(t => !t.isConducted && !t.isCancelled).length || 0;
  
  const actualAttended = allAttendance?.filter(a => a.status === 'attended').length || 0;
  const attendedCount = subject?.classesAttended !== undefined ? subject.classesAttended : actualAttended;

  const pred75 = calculatePrediction(attendedCount, conductedClasses, futureClasses, 75);
  const pred85 = calculatePrediction(attendedCount, conductedClasses, futureClasses, 85);

  const currentPercent = conductedClasses === 0 ? 100 : (attendedCount / conductedClasses) * 100;

  const getStatusColor = (percent: number) => {
    if (percent >= 85) return 'text-green-500 bg-green-500/10 border-green-500/20';
    if (percent >= 75) return 'text-yellow-500 bg-yellow-500/10 border-yellow-500/20';
    return 'text-red-500 bg-red-500/10 border-red-500/20';
  };

  return (
    <div className="p-8 max-w-6xl mx-auto pb-24">
      <Link to="/subjects" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Subjects
      </Link>
      
      <div className="flex items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-6 h-12 rounded-sm shrink-0" style={{ backgroundColor: subject.color }} />
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{subject.name}</h1>
            <p className="text-muted-foreground">{semester?.name}</p>
          </div>
        </div>
        <button 
          onClick={handleDeleteSubject}
          className="text-red-500 hover:text-red-600 bg-red-500/10 hover:bg-red-500/20 px-4 py-2 rounded-md font-medium text-sm transition-colors flex items-center gap-2"
        >
          <Trash2 className="w-4 h-4" /> Delete Subject
        </button>
      </div>

      <div className="grid md:grid-cols-3 gap-6 mb-8">
        <div className={`p-6 rounded-xl border ${getStatusColor(currentPercent)}`}>
          <h3 className="text-sm font-medium uppercase tracking-wider mb-2 opacity-80">Current Attendance</h3>
          <div className="text-5xl font-bold tracking-tighter mb-2">
            {currentPercent.toFixed(1)}%
          </div>
          <p className="text-sm opacity-90">
            {attendedCount} out of {conductedClasses} classes attended
          </p>
        </div>

        <div className="p-6 rounded-xl border border-border bg-card shadow-sm">
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">75% Target</h3>
          {pred75.possible ? (
            <div>
              <div className="text-3xl font-bold">{pred75.required} <span className="text-lg text-muted-foreground font-normal">classes</span></div>
              <p className="text-sm text-muted-foreground mt-2">Required to attend out of {futureClasses} future classes.</p>
              {pred75.status === 'at-risk' && <div className="mt-3 text-xs font-medium text-yellow-500">At Risk</div>}
              {pred75.status === 'safe' && <div className="mt-3 text-xs font-medium text-green-500">Safe Zone</div>}
            </div>
          ) : (
            <div className="text-xl font-bold text-red-500 mt-2">Impossible</div>
          )}
        </div>

        <div className="p-6 rounded-xl border border-border bg-card shadow-sm">
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">85% Target</h3>
          {pred85.possible ? (
            <div>
              <div className="text-3xl font-bold">{pred85.required} <span className="text-lg text-muted-foreground font-normal">classes</span></div>
              <p className="text-sm text-muted-foreground mt-2">Required to attend out of {futureClasses} future classes.</p>
            </div>
          ) : (
            <div className="text-xl font-bold text-red-500 mt-2">Impossible</div>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <div>
          <h2 className="text-xl font-semibold mb-4">Timetable Schedule</h2>
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm mb-6">
            <form onSubmit={handleAddSchedule} className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2 col-span-2">
                  <label className="text-sm font-medium">Day of Week</label>
                  <select 
                    className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(Number(e.target.value) as DayOfWeek)}
                  >
                    {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Start Time</label>
                  <input type="time" className="w-full h-10 rounded-md border border-input px-3" value={startTime} onChange={e => setStartTime(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">End Time</label>
                  <input type="time" className="w-full h-10 rounded-md border border-input px-3" value={endTime} onChange={e => setEndTime(e.target.value)} />
                </div>
              </div>
              <button className="bg-primary text-primary-foreground h-10 px-4 rounded-md font-medium mt-2 flex items-center justify-center gap-2">
                <Plus className="w-4 h-4"/> Add Scheduled Class
              </button>
            </form>
          </div>

          <div className="space-y-3">
            {schedules?.map(sch => (
              <div key={sch.id} className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border border-border">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-muted-foreground"/>
                  <div>
                    <div className="font-medium text-foreground">{DAYS[sch.dayOfWeek]}</div>
                    <div className="text-sm text-muted-foreground">{sch.startTime} - {sch.endTime}</div>
                  </div>
                </div>
                <button 
                  onClick={() => db.schedules.delete(sch.id!)}
                  className="p-2 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 rounded-md transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-xl font-semibold mb-4">Attendance Input</h2>
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
             <div className="space-y-4">
              <label className="text-sm font-medium text-muted-foreground">Quick Override: Manually input classes to see predictions.</label>
              
              <div className="flex gap-4 items-center">
                <input 
                  type="number" 
                  min="0"
                  placeholder="e.g. 20"
                  className="w-32 flex h-12 text-lg rounded-md border border-input bg-background px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  value={manualConductedInput}
                  onChange={(e) => handleUpdateConducted(e.target.value)}
                />
                <span className="text-sm font-medium">Classes Conducted (Held)</span>
              </div>

              <div className="flex gap-4 items-center">
                <input 
                  type="number" 
                  min="0"
                  placeholder="e.g. 15"
                  className="w-32 flex h-12 text-lg rounded-md border border-input bg-background px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  value={manualAttendedInput}
                  onChange={(e) => handleUpdateAttended(e.target.value)}
                />
                <span className="text-sm font-medium">Classes Attended</span>
              </div>

              <p className="text-sm text-muted-foreground mt-4 border-t border-border pt-4">
                Normally, stats are calculated automatically from your college calendar and timetable. Erase the inputs above to reset to automatic calculation.
              </p>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
