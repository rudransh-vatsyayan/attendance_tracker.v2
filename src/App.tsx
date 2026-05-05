import { HashRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { CalendarDays, LayoutDashboard, Settings } from 'lucide-react';
import { Dashboard } from './pages/Dashboard';
import { SemesterSetup } from './pages/SemesterSetup';
import { SubjectList } from './pages/SubjectList';
import { SubjectDetail } from './pages/SubjectDetail';
import { CalendarView } from './pages/CalendarView';
import { UpcomingSchedule } from './pages/UpcomingSchedule';
import { Map } from 'lucide-react';

function Navigation() {
  const location = useLocation();

  const links = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/upcoming', icon: Map, label: 'Critical Planner' },
    { to: '/subjects', icon: CalendarDays, label: 'Subjects & Timetable' },
    { to: '/calendar', icon: CalendarDays, label: 'College Calendar' },
    { to: '/settings', icon: Settings, label: 'Semester Setup' },
  ];

  return (
    <nav className="w-64 bg-card border-r border-border min-h-screen p-4 flex flex-col gap-2 relative">
      <div className="mb-8 px-2">
        <h1 className="text-xl font-bold tracking-tight text-primary">Attendance<br/>Tracker</h1>
      </div>
      
      {links.map((link) => {
        const Icon = link.icon;
        const isActive = location.pathname === link.to || (link.to !== '/' && location.pathname.startsWith(link.to));
        
        return (
          <Link
            key={link.to}
            to={link.to}
            className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
              isActive 
                ? 'bg-primary/10 text-primary font-medium' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            <Icon className="w-5 h-5" />
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

export default function App() {
  return (
    <HashRouter>
      <div className="flex min-h-screen bg-background">
        <Navigation />
        <main className="flex-1 overflow-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/subjects" element={<SubjectList />} />
            <Route path="/subjects/:id" element={<SubjectDetail />} />
            <Route path="/calendar" element={<CalendarView />} />
            <Route path="/upcoming" element={<UpcomingSchedule />} />
            <Route path="/settings" element={<SemesterSetup />} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  );
}
