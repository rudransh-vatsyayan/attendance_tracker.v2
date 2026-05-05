import Dexie, { type EntityTable } from 'dexie';

export interface Semester {
  id?: number;
  name: string;
  startDate: string; // ISO date string (YYYY-MM-DD)
  endDate: string;
  isActive: boolean;
}

export interface Subject {
  id?: number;
  semesterId: number;
  name: string;
  color: string;
  targetPercentage: number; // default 75
  classesAttended?: number; // fallback manual entry
  classesConducted?: number; // manual override for classes held
}

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday, 1 = Monday, etc.

export interface Schedule {
  id?: number;
  subjectId: number;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:mm
  endTime: string;
  isCustomSaturday?: boolean; // flag if this is a custom timing for saturday
  isSaturdayOff?: boolean; // explicitly off for saturday for this subject?
}

export interface Holiday {
  id?: number;
  date: string; // YYYY-MM-DD
  description: string;
  type: 'global' | 'subject' | 'timetable_swap';
  subjectId?: number; // only if type is 'subject'
  followsDayOfWeek?: DayOfWeek; // only if type is 'timetable_swap'
}

export interface AttendanceRecord {
  id?: number;
  subjectId: number;
  date: string; // YYYY-MM-DD
  status: 'attended' | 'missed' | 'cancelled';
}

const db = new Dexie('AttendanceDB') as Dexie & {
  semesters: EntityTable<Semester, 'id'>;
  subjects: EntityTable<Subject, 'id'>;
  schedules: EntityTable<Schedule, 'id'>;
  holidays: EntityTable<Holiday, 'id'>;
  attendance: EntityTable<AttendanceRecord, 'id'>;
};

// Schema declaration
db.version(1).stores({
  semesters: '++id, name, isActive',
  subjects: '++id, semesterId, name',
  schedules: '++id, subjectId, dayOfWeek',
  holidays: '++id, date, type, subjectId',
  attendance: '++id, subjectId, date, status'
});

db.version(2).stores({
  holidays: '++id, date, type, subjectId, followsDayOfWeek'
}).upgrade(tx => {
  // Safe migration, older clients don't crash
});

export { db };
