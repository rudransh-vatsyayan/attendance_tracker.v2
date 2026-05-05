import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { Link } from 'react-router-dom';
import { generateClassTimeline, calculatePrediction } from '../utils/engine';
import { useMemo } from 'react';
import { AlertCircle, CheckCircle2, ShieldAlert, Calendar } from 'lucide-react';
import { format } from 'date-fns';

export function Dashboard() {
  const activeSemester = useLiveQuery(() => db.semesters.filter(s => s.isActive).first(), []);
  const subjects = useLiveQuery(() => activeSemester?.id ? db.subjects.where('semesterId').equals(activeSemester.id).toArray() : [], [activeSemester?.id]);
  const allSchedules = useLiveQuery(() => db.schedules.toArray(), []);
  const allHolidays = useLiveQuery(() => db.holidays.toArray(), []);

  const subjectStats = useMemo(() => {
    if (!activeSemester || !subjects || !allSchedules || !allHolidays) return [];

    return subjects.map(sub => {
      const subSchedules = allSchedules.filter(s => s.subjectId === sub.id);
      const timeline = generateClassTimeline(
        activeSemester.startDate, 
        activeSemester.endDate, 
        subSchedules, 
        allHolidays, 
        sub.id!
      );

      const timelineConducted = timeline.filter(t => t.isConducted && !t.isCancelled).length;
      const conducted = sub.classesConducted !== undefined ? sub.classesConducted : timelineConducted;
      const future = timeline.filter(t => !t.isConducted && !t.isCancelled).length;
      
      // We read manual input override or fallback to actual attendance records (assumed 0 here for simplicity as we rely on the manual inputs from details)
      const attended = sub.classesAttended || 0; 
      const currentPercent = conducted === 0 ? 100 : (attended / conducted) * 100;
      const pred = calculatePrediction(attended, conducted, future, 75);

      return {
        ...sub,
        conducted,
        future,
        attended,
        currentPercent,
        pred
      };
    });
  }, [activeSemester, subjects, allSchedules, allHolidays]);

  if (!activeSemester) {
     return (
      <div className="p-8 max-w-4xl mx-auto flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="bg-primary/10 p-4 rounded-full mb-6">
          <AlertCircle className="w-12 h-12 text-primary" />
        </div>
        <h2 className="text-3xl font-bold mb-4 tracking-tight">Welcome to Attendance Tracker</h2>
        <p className="text-lg text-muted-foreground mb-8 max-w-lg">Before you can track attendance or get predictions, you need to set up your current semester.</p>
        <Link to="/settings" className="bg-primary text-primary-foreground px-6 py-3 rounded-lg font-medium text-lg hover:opacity-90 transition-opacity">
          Setup Semester
        </Link>
      </div>
    );
  }

  const globalAttended = subjectStats.reduce((acc, s) => acc + s.attended, 0);
  const globalConducted = subjectStats.reduce((acc, s) => acc + s.conducted, 0);
  const globalFuture = subjectStats.reduce((acc, s) => acc + s.future, 0);
  const globalCurrentPercent = globalConducted === 0 ? 100 : (globalAttended / globalConducted) * 100;
  
  const target75 = calculatePrediction(globalAttended, globalConducted, globalFuture, 75);
  const target85 = calculatePrediction(globalAttended, globalConducted, globalFuture, 85);

  return (
    <div className="p-8 max-w-6xl mx-auto pb-24">
      <div className="mb-10">
        <h1 className="text-4xl font-bold tracking-tight mb-2">Dashboard</h1>
        <p className="text-xl text-muted-foreground">{activeSemester.name} Overview</p>
      </div>

      <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 mb-8 flex flex-col md:flex-row shadow-sm">
        <div className="flex-1 pr-6 flex flex-col justify-center border-b md:border-b-0 md:border-r border-border/50 pb-6 md:pb-0 mb-6 md:mb-0">
          <div className="flex items-center gap-2 text-primary font-semibold mb-2">
            <Calendar className="w-5 h-5" /> Today is {format(new Date(), 'EEEE, MMMM do')}
          </div>
          <h2 className="text-2xl font-bold mb-1">Total Attendance: {globalCurrentPercent.toFixed(1)}%</h2>
          <p className="text-muted-foreground">You have attended <span className="font-semibold text-foreground">{globalAttended}</span> out of <span className="font-semibold text-foreground">{globalConducted}</span> conducted classes.</p>
        </div>
        <div className="flex-1 md:pl-6 flex flex-col justify-center">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Actionable Targets</h3>
            <span className="text-xs font-medium bg-muted border border-border px-2 py-1 rounded text-muted-foreground">{globalFuture} future classes remain</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-card border border-border p-3 rounded-lg shadow-sm">
              <div className="text-xs font-semibold text-muted-foreground mb-1 uppercase tracking-wider">75% Benchmark</div>
              {target75.possible ? (
                 <div className="text-2xl font-bold">{target75.required} <span className="text-sm font-normal text-muted-foreground">more classes</span></div>
              ) : (
                 <div className="text-sm font-bold text-red-500 mt-1">Impossible</div>
              )}
            </div>
            <div className="bg-card border border-border p-3 rounded-lg shadow-sm">
              <div className="text-xs font-semibold text-muted-foreground mb-1 uppercase tracking-wider">85% Benchmark</div>
              {target85.possible ? (
                 <div className="text-2xl font-bold">{target85.required} <span className="text-sm font-normal text-muted-foreground">more classes</span></div>
              ) : (
                 <div className="text-sm font-bold text-red-500 mt-1">Impossible</div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-12">
        <div className="p-6 rounded-2xl bg-card border border-border shadow-sm flex items-center justify-between">
          <div>
            <div className="text-muted-foreground font-medium mb-1">Subjects At Risk</div>
            <div className="text-sm text-muted-foreground opacity-80">&lt; 75% Target</div>
          </div>
          <div className="text-5xl font-bold flex items-center gap-3">
            {subjectStats.filter(s => s.pred.status === 'at-risk' || s.pred.status === 'impossible').length}
            <ShieldAlert className="w-8 h-8 text-yellow-500" />
          </div>
        </div>
        <div className="p-6 rounded-2xl bg-card border border-border shadow-sm flex items-center justify-between">
          <div>
            <div className="text-muted-foreground font-medium mb-1">Safe Subjects</div>
            <div className="text-sm text-muted-foreground opacity-80">&ge; 75% Target</div>
          </div>
          <div className="text-5xl font-bold flex items-center gap-3">
            {subjectStats.filter(s => s.pred.status === 'safe').length}
            <CheckCircle2 className="w-8 h-8 text-green-500" /> 
          </div>
        </div>
      </div>

      <h2 className="text-2xl font-bold mb-6">Subject Tracker</h2>
      <div className="grid gap-4">
        {subjectStats.map(stat => (
          <div key={stat.id} className="p-6 rounded-xl border border-border bg-card shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-3 h-12 rounded-sm" style={{ backgroundColor: stat.color }} />
              <div>
                <h3 className="text-xl font-bold">{stat.name}</h3>
                <div className="text-sm text-muted-foreground mt-1">
                  {stat.conducted} classes conducted • {stat.future} remaining
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-8">
              <div className="text-right">
                <div className="text-sm font-medium text-muted-foreground mb-1">Status (75%)</div>
                {stat.pred.status === 'safe' && <div className="inline-flex px-2 py-1 rounded-md bg-green-500/10 text-green-500 text-sm font-medium">Safe</div>}
                {stat.pred.status === 'at-risk' && <div className="inline-flex px-2 py-1 rounded-md bg-yellow-500/10 text-yellow-500 text-sm font-medium">At Risk</div>}
                {stat.pred.status === 'impossible' && <div className="inline-flex px-2 py-1 rounded-md bg-red-500/10 text-red-500 text-sm font-medium">Impossible</div>}
              </div>
              <Link to={`/subjects/${stat.id}`} className="px-4 py-2 bg-muted hover:bg-muted/80 rounded-md font-medium text-sm transition-colors">
                Details
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
