import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useState } from 'react';
import { format } from 'date-fns';

export function SemesterSetup() {
  const semesters = useLiveQuery(() => db.semesters.toArray(), []);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !startDate || !endDate) return;

    // Set all existing semesters to inactive
    await db.semesters.toCollection().modify({ isActive: false });

    await db.semesters.add({
      name,
      startDate,
      endDate,
      isActive: true,
    });

    setName('');
    setStartDate('');
    setEndDate('');
  };

  const handleSetActive = async (id: number) => {
    await db.transaction('rw', db.semesters, async () => {
      await db.semesters.toCollection().modify({ isActive: false });
      await db.semesters.update(id, { isActive: true });
    });
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-8 block">
        <h1 className="text-3xl font-bold tracking-tight">Semester Setup</h1>
        <p className="text-muted-foreground mt-2">Configure your academic timeline to accurately calculate total classes.</p>
      </div>

      <div className="bg-card border border-border rounded-xl p-6 shadow-sm mb-12">
        <h2 className="text-xl font-semibold mb-6">Create New Semester</h2>
        <form onSubmit={handleCreate} className="grid gap-6 md:grid-cols-3 items-end">
          <div className="space-y-2">
            <label className="text-sm font-medium">Semester Name</label>
            <input 
              type="text" 
              placeholder="e.g. Sem 3 (2025-2026)" 
              className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Start Date</label>
            <input 
              type="date" 
              className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">End Date</label>
            <input 
              type="date" 
              className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div className="md:col-span-3 flex justify-end">
            <button className="bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 rounded-md font-medium transition-colors">
              Save Semester
            </button>
          </div>
        </form>
      </div>

      <div>
        <h2 className="text-xl font-semibold mb-4">Saved Semesters</h2>
        <div className="grid gap-4">
          {semesters?.map((sem) => (
            <div key={sem.id} className={`flex items-center justify-between p-4 rounded-lg border ${sem.isActive ? 'border-primary bg-primary/5' : 'border-border bg-card'}`}>
              <div>
                <h3 className="font-medium text-lg flex items-center gap-2">
                  {sem.name}
                  {sem.isActive && <span className="bg-primary text-primary-foreground text-xs px-2 py-0.5 rounded-full">Active</span>}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {format(new Date(sem.startDate), 'MMM d, yyyy')} — {format(new Date(sem.endDate), 'MMM d, yyyy')}
                </p>
              </div>
              {!sem.isActive && (
                <button 
                  onClick={() => sem.id && handleSetActive(sem.id)}
                  className="text-sm border border-input bg-background hover:bg-accent hover:text-accent-foreground h-9 px-3 rounded-md transition-colors"
                >
                  Set Active
                </button>
              )}
            </div>
          ))}
          {semesters?.length === 0 && (
            <div className="text-center py-12 border border-dashed rounded-lg text-muted-foreground">
              No semesters configured yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
