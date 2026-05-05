import { useLiveQuery } from 'dexie-react-hooks';
import { db, type DayOfWeek } from '../db/db';
import { Link } from 'react-router-dom';
import { Plus, Clock, X } from 'lucide-react';
import { useState } from 'react';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const COLORS = ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#d946ef', '#f43f5e'];

interface InlineSchedule {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
}

export function SubjectList() {
  const activeSemester = useLiveQuery(() => db.semesters.filter(s => s.isActive).first(), []);
  const subjects = useLiveQuery(
    () => activeSemester?.id ? db.subjects.where('semesterId').equals(activeSemester.id).toArray() : [],
    [activeSemester?.id]
  );
  const allSchedules = useLiveQuery(() => db.schedules.toArray(), []);
  
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [subName, setSubName] = useState('');
  const [subColor, setSubColor] = useState(COLORS[0]);
  
  const [newSchedules, setNewSchedules] = useState<InlineSchedule[]>([{ dayOfWeek: 1, startTime: '09:00', endTime: '10:00' }]);

  const handleAddScheduleRow = () => {
    setNewSchedules([...newSchedules, { dayOfWeek: 1, startTime: '09:00', endTime: '10:00' }]);
  };
  
  const handleRemoveScheduleRow = (index: number) => {
    setNewSchedules(newSchedules.filter((_, i) => i !== index));
  };

  const handleScheduleChange = (index: number, field: keyof InlineSchedule, value: string | number) => {
    const updated = [...newSchedules];
    updated[index] = { ...updated[index], [field]: value };
    setNewSchedules(updated);
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSemester?.id || !subName) return;
    
    const subjectId = await db.subjects.add({
      semesterId: activeSemester.id,
      name: subName,
      color: subColor,
      targetPercentage: 75,
    });
    
    // Add all schedules
    for (const sch of newSchedules) {
      await db.schedules.add({
        subjectId: subjectId as number,
        dayOfWeek: sch.dayOfWeek,
        startTime: sch.startTime,
        endTime: sch.endTime,
      });
    }
    
    setSubName('');
    setNewSchedules([{ dayOfWeek: 1, startTime: '09:00', endTime: '10:00' }]);
    setIsAddOpen(false);
  };

  if (activeSemester === undefined) return null; // loading

  if (activeSemester === null) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center border border-dashed rounded-xl mt-12 bg-card">
        <h2 className="text-2xl font-bold mb-2">No Active Semester</h2>
        <p className="text-muted-foreground mb-6">Please configure and activate a semester first.</p>
        <Link to="/settings" className="bg-primary text-primary-foreground px-4 py-2 rounded-md font-medium">Go to Settings</Link>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-6xl mx-auto pb-24">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Subjects & Timetable</h1>
          <p className="text-muted-foreground mt-2">Manage your subjects and weekly structure for {activeSemester.name}.</p>
        </div>
        {!isAddOpen && (
          <button 
            onClick={() => setIsAddOpen(true)}
            className="bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 rounded-md font-medium flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Add Subject
          </button>
        )}
      </div>

      {isAddOpen && (
        <div className="bg-card border border-border rounded-xl p-6 mb-8 shadow-sm">
          <h2 className="text-xl font-semibold mb-4">Add New Subject</h2>
          <form onSubmit={handleAddSubject} className="flex flex-col gap-6">
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium">Subject Name</label>
                <input 
                  type="text" 
                  autoFocus
                  required
                  placeholder="e.g. Mathematics"
                  className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Color Label</label>
                <div className="flex gap-2 h-10 items-center">
                  {COLORS.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSubColor(c)}
                      className={`w-8 h-8 rounded-full transition-transform hover:scale-110 ${subColor === c ? 'ring-2 ring-offset-2 ring-background scale-110' : ''}`}
                      style={{ backgroundColor: c, outlineColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
            
            <div className="border border-border rounded-lg p-4 bg-muted/30">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Class Timings</h3>
                <button type="button" onClick={handleAddScheduleRow} className="text-xs text-primary font-medium flex items-center gap-1 hover:underline">
                  <Plus className="w-3 h-3" /> Add Time
                </button>
              </div>
              
              <div className="space-y-3">
                {newSchedules.map((sch, index) => (
                  <div key={index} className="flex flex-wrap md:flex-nowrap gap-3 items-end bg-background p-3 rounded border border-border">
                    <div className="flex-1 space-y-1">
                      <label className="text-xs text-muted-foreground">Day</label>
                      <select 
                        className="w-full h-9 rounded-md border border-input px-2 text-sm bg-background"
                        value={sch.dayOfWeek}
                        onChange={(e) => handleScheduleChange(index, 'dayOfWeek', Number(e.target.value))}
                      >
                        {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
                      </select>
                    </div>
                    <div className="w-32 space-y-1">
                      <label className="text-xs text-muted-foreground">Start</label>
                      <input 
                        type="time" 
                        required
                        className="w-full h-9 rounded-md border border-input px-2 text-sm bg-background"
                        value={sch.startTime}
                        onChange={(e) => handleScheduleChange(index, 'startTime', e.target.value)}
                      />
                    </div>
                    <div className="w-32 space-y-1">
                      <label className="text-xs text-muted-foreground">End</label>
                      <input 
                        type="time" 
                        required
                        className="w-full h-9 rounded-md border border-input px-2 text-sm bg-background"
                        value={sch.endTime}
                        onChange={(e) => handleScheduleChange(index, 'endTime', e.target.value)}
                      />
                    </div>
                    {newSchedules.length > 1 && (
                      <button 
                        type="button" 
                        onClick={() => handleRemoveScheduleRow(index)}
                        className="h-9 w-9 flex items-center justify-center text-muted-foreground hover:bg-destructive/10 hover:text-destructive rounded-md"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3 justify-end pt-2 border-t border-border mt-2">
              <button 
                type="button" 
                onClick={() => setIsAddOpen(false)}
                className="h-10 px-4 py-2 border border-input rounded-md font-medium hover:bg-muted"
              >
                Cancel
              </button>
              <button type="submit" className="bg-primary text-primary-foreground h-10 px-6 py-2 rounded-md font-medium hover:bg-primary/90">
                Save Subject
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {subjects?.map(subject => {
          const subSchedules = allSchedules?.filter(s => s.subjectId === subject.id) || [];
          
          return (
            <Link 
              key={subject.id} 
              to={`/subjects/${subject.id}`}
              className="block group bg-card transition-all hover:shadow-md border border-border hover:border-primary/50 rounded-xl overflow-hidden"
            >
              <div className="h-2 w-full" style={{ backgroundColor: subject.color }} />
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-xl font-semibold leading-tight group-hover:text-primary transition-colors">{subject.name}</h3>
                </div>
                
                <div className="space-y-3 mt-4">
                  <div className="flex items-center text-sm text-muted-foreground gap-2 font-medium">
                    <Clock className="w-4 h-4" />
                    <span>{subSchedules.length} classes per week</span>
                  </div>
                  {subSchedules.length > 0 && (
                    <div className="flex flex-col gap-1.5 mt-2">
                      {subSchedules.map(sch => (
                        <div key={sch.id} className="text-xs px-2.5 py-1.5 bg-muted rounded-md border border-border flex justify-between items-center">
                          <span className="font-medium">{DAYS[sch.dayOfWeek].slice(0,3)}</span>
                          <span className="text-muted-foreground">{sch.startTime} - {sch.endTime}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {subSchedules.length === 0 && (
                    <div className="text-xs text-yellow-600 mt-2 bg-yellow-500/10 px-2 py-1 inline-block rounded border border-yellow-500/20 font-medium">
                      Timetable not configured
                    </div>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
        {subjects?.length === 0 && (
          <div className="md:col-span-2 lg:col-span-3 text-center py-16 border border-dashed rounded-xl bg-card">
            <h3 className="text-lg font-semibold mb-2">No subjects configured</h3>
            <p className="text-muted-foreground">Get started by creating your first subject and its schedule.</p>
          </div>
        )}
      </div>

      {subjects && subjects.length > 0 && (
        <div className="mt-16 border-t border-border pt-12">
          <div className="mb-8">
            <h2 className="text-2xl font-bold tracking-tight">Consolidated Timetable</h2>
            <p className="text-muted-foreground mt-1">Your weekly schedule at a glance.</p>
          </div>
          
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {DAYS.map((day, i) => {
              const daySchedules = allSchedules?.filter(s => s.dayOfWeek === i && subjects.some(sub => sub.id === s.subjectId));
              if (!daySchedules || daySchedules.length === 0) return null;
              
              const sorted = [...daySchedules].sort((a, b) => a.startTime.localeCompare(b.startTime));
              
              return (
                <div key={day} className="bg-card border border-border rounded-xl shadow-sm overflow-hidden flex flex-col">
                  <div className="bg-muted/50 p-4 border-b border-border font-semibold text-lg">{day}</div>
                  <div className="p-4 flex flex-col gap-4 flex-1">
                    {sorted.map(sch => {
                      const sub = subjects.find(s => s.id === sch.subjectId);
                      if (!sub) return null;
                      return (
                        <div key={sch.id} className="relative pl-4 border-b border-border/50 pb-4 last:border-0 last:pb-0">
                          <div className="absolute left-0 top-1 bottom-1 w-1 rounded-full" style={{ backgroundColor: sub.color }} />
                          <div className="font-semibold text-foreground/90">{sub.name}</div>
                          <div className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1 font-medium bg-muted w-fit px-2 py-0.5 rounded-md">
                            <Clock className="w-3.5 h-3.5" />
                            {sch.startTime} - {sch.endTime}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
