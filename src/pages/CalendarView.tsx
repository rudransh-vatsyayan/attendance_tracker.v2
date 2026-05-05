import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type DayOfWeek } from '../db/db';
import { Calendar as CalendarIcon, Trash2, Plus, ArrowRight } from 'lucide-react';
import { format, isWithinInterval } from 'date-fns';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function CalendarView() {
  const activeSemester = useLiveQuery(() => db.semesters.filter(s => s.isActive).first(), []);
  const allEvents = useLiveQuery(() => db.holidays.toArray(), []);

  const [date, setDate] = useState('');
  const [desc, setDesc] = useState('');
  const [type, setType] = useState<'global' | 'timetable_swap'>('global');
  const [followsDay, setFollowsDay] = useState<DayOfWeek>(1);

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !desc) return;

    await db.holidays.add({
      date,
      description: desc,
      type,
      followsDayOfWeek: type === 'timetable_swap' ? followsDay : undefined,
    });

    setDate('');
    setDesc('');
    setType('global');
    setFollowsDay(1);
  };

  const handleDelete = async (id: number) => {
    if (confirm('Delete this event?')) {
      await db.holidays.delete(id);
    }
  };

  if (!activeSemester) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center border border-dashed rounded-xl mt-12 bg-card">
        <h2 className="text-2xl font-bold mb-2">No Active Semester</h2>
        <p className="text-muted-foreground">Please configure and activate a semester first.</p>
      </div>
    );
  }

  const semesterEvents = allEvents?.filter(h => {
    try {
      const d = new Date(h.date);
      return isWithinInterval(d, { start: new Date(activeSemester.startDate), end: new Date(activeSemester.endDate) });
    } catch {
      return false;
    }
  }).sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()) || [];

  return (
    <div className="p-8 max-w-4xl mx-auto pb-24">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">College Calendar</h1>
        <p className="text-muted-foreground mt-2">Manage college holidays and special timetable swaps (like working Saturdays).</p>
      </div>

      <div className="bg-card border border-border rounded-xl p-6 shadow-sm mb-12">
        <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
          <Plus className="w-5 h-5 text-primary" /> Add New Event
        </h2>
        <form onSubmit={handleAddEvent} className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium">Date</label>
            <input 
              type="date" 
              required
              min={activeSemester.startDate}
              max={activeSemester.endDate}
              className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Event Name / Description</label>
            <input 
              type="text" 
              required
              placeholder="e.g. Diwali Holiday, or Working Saturday"
              className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Event Type</label>
            <select 
              className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={type}
              onChange={(e) => setType(e.target.value as any)}
            >
              <option value="global">College Holiday (No Classes)</option>
              <option value="timetable_swap">Special Working Day (Timetable Swap)</option>
            </select>
            <p className="text-xs text-muted-foreground mt-1">Holidays cancel all classes. Swaps make the date follow another day's timetable.</p>
          </div>

          {type === 'timetable_swap' && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Follows Timetable Of:</label>
              <select 
                className="w-full flex h-10 rounded-md border border-input bg-primary/10 border-primary/20 text-primary font-medium px-3 py-2 text-sm"
                value={followsDay}
                onChange={(e) => setFollowsDay(Number(e.target.value) as DayOfWeek)}
              >
                {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
              </select>
            </div>
          )}

          <div className="md:col-span-2 flex justify-end mt-2">
            <button className="bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-6 py-2 rounded-md font-medium transition-colors">
              Save Event
            </button>
          </div>
        </form>
      </div>

      <div>
        <h2 className="text-xl font-semibold mb-4">Saved Events ({semesterEvents.length})</h2>
        <div className="grid gap-3">
          {semesterEvents.map((evt) => (
            <div key={evt.id} className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-lg border border-border bg-card hover:border-primary/50 transition-colors">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <CalendarIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">{evt.description}</h3>
                  <div className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                    {format(new Date(evt.date), 'EEEE, MMMM do, yyyy')}
                  </div>
                </div>
              </div>
              
              <div className="mt-4 md:mt-0 flex items-center gap-4 md:justify-end">
                {evt.type === 'timetable_swap' ? (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-500 text-sm font-medium">
                    <span>{DAYS[new Date(evt.date).getDay()]}</span>
                    <ArrowRight className="w-3 h-3" />
                    <span>Follows {DAYS[evt.followsDayOfWeek!]}</span>
                  </div>
                ) : (
                  <div className="px-3 py-1.5 rounded-md bg-red-500/10 border border-red-500/20 text-red-500 text-sm font-medium">
                    Holiday (No Classes)
                  </div>
                )}
                
                <button 
                  onClick={() => evt.id && handleDelete(evt.id)}
                  className="p-2 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 rounded-md transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {semesterEvents.length === 0 && (
            <div className="text-center py-12 border border-dashed rounded-lg text-muted-foreground">
              No holidays or timetable swaps scheduled.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
