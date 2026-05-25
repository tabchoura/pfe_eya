import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Users, CalendarCheck, CheckSquare,
  Umbrella, TrendingUp, BarChart3, Zap, Gift,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

const allLinks = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', roles: ['admin', 'manager', 'employee'] },
  { to: '/employees', icon: Users, label: 'Employees', roles: ['admin', 'manager'] },
  { to: '/attendance', icon: CalendarCheck, label: 'Attendance', roles: ['admin', 'manager', 'employee'] },
  { to: '/tasks', icon: CheckSquare, label: 'Tasks', roles: ['admin', 'manager', 'employee'] },
  { to: '/leaves', icon: Umbrella, label: 'Leaves', roles: ['admin', 'manager', 'employee'] },
  { to: '/kpis', icon: TrendingUp, label: 'KPIs', roles: ['admin', 'manager', 'employee'] },
  { to: '/analytics', icon: BarChart3, label: 'Analytics', roles: ['admin', 'manager', 'employee'] },
  { to: '/bonuses', icon: Gift, label: 'Bonuses', roles: ['admin', 'manager', 'employee'] },
];

export default function Sidebar() {
  const user = useAuthStore((s) => s.user);

  const links = allLinks.filter((l) => user && l.roles.includes(user.role));

  return (
    <aside className="w-60 bg-slate-900 flex flex-col flex-shrink-0">
      <div className="flex items-center gap-2.5 px-5 h-16 border-b border-white/10">
        <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
          <Zap size={16} className="text-white" />
        </div>
        <div>
          <p className="text-white font-semibold text-sm leading-none">EPMS</p>
          <p className="text-slate-400 text-xs mt-0.5">Performance Suite</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {links.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `sidebar-link${isActive ? ' active' : ''}`
            }
          >
            <Icon size={17} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-3 py-3 border-t border-white/10">
        <div className="flex items-center gap-2.5 px-3 py-2">
          <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {user?.email?.[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-white text-xs font-medium truncate">{user?.email}</p>
            <p className="text-slate-400 text-xs capitalize">{user?.role}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
