import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  Compass,
  Award,
  AlertTriangle,
  FolderOpen,
  GitPullRequest,
  Users,
  CheckSquare,
  Settings,
  LogOut,
  Menu,
  X,
  WifiOff,
  Bookmark,
  FileBarChart2,
  Video,
  MessageSquareText,
} from 'lucide-react';
import { useAuth, type AccountRole } from '../context/AuthContext';
import { roleLabel } from '../lib/api';
import { NotificationCenter } from './SharedUI';
import { PWAInstallButton, OfflineBanner } from './PWAInstallButton';
import { BrandLogo } from './BrandLogo';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ROLE_NAV: Record<AccountRole, NavItem[]> = {
  TRAINEE: [
    { to: '/trainee', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/trainee/catalogue', label: 'Available Courses', icon: Compass },
    { to: '/trainee/enrolled', label: 'Enrolled Courses', icon: BookOpen },
    { to: '/trainee/live-classes', label: 'Live Classes', icon: Video },
    { to: '/trainee/doubt-solver', label: 'AI Doubt Solver', icon: MessageSquareText },
    { to: '/trainee/opportunities', label: 'Opportunity Hub', icon: Bookmark },
    { to: '/trainee/issues', label: 'My Issues', icon: AlertTriangle },
    { to: '/trainee/certificates', label: 'Certificates', icon: Award },
    { to: '/trainee/offline', label: 'Offline Workspace', icon: WifiOff },
  ],
  COURSE_CREATOR: [
    { to: '/creator', label: 'My Courses', icon: BookOpen },
    { to: '/creator/approvals', label: 'Proposal Approvals', icon: GitPullRequest },
    { to: '/creator/issues', label: 'Issue Status', icon: AlertTriangle },
    { to: '/creator/library', label: 'Trainer Library', icon: FolderOpen },
  ],
  COURSE_MENTOR: [
    { to: '/mentor', label: 'Assigned Courses', icon: BookOpen },
    { to: '/mentor/proposals', label: 'My Proposals', icon: GitPullRequest },
    { to: '/mentor/issues', label: 'Issue Status', icon: AlertTriangle },
    { to: '/mentor/library', label: 'Trainer Library', icon: FolderOpen },
  ],
  OPPORTUNITY_CURATOR: [
    { to: '/curator', label: 'Opportunity Hub', icon: Bookmark },
  ],
  ADMIN: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard },
    { to: '/admin/users', label: 'Users & Approvals', icon: Users },
    { to: '/admin/courses', label: 'Course Oversight', icon: BookOpen },
    { to: '/admin/competency', label: 'Competency & Recruitment', icon: CheckSquare },
    { to: '/admin/issues', label: 'Issue Status & SLA', icon: FileBarChart2 },
    { to: '/admin/opportunities', label: 'Opportunity Hub', icon: Bookmark },
    { to: '/admin/settings', label: 'Platform Settings', icon: Settings },
  ],
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const navItems = ROLE_NAV[user.role];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const renderNavLinks = (closeOnClick = false) => (
    <nav className="space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isRoot =
          item.to === '/trainee' ||
          item.to === '/creator' ||
          item.to === '/mentor' ||
          item.to === '/curator' ||
          item.to === '/admin';
        const active = isRoot
          ? location.pathname === item.to
          : location.pathname.startsWith(item.to);

        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={() => closeOnClick && setMobileOpen(false)}
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              active
                ? 'bg-[#2F3E46] text-white'
                : 'text-[#2F3E46] hover:bg-[#F2F0EC]'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F9F8F6] text-[#1F2937] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-[#E3E0D8] bg-white shrink-0">
        <div className="flex h-16 items-center px-4 border-b border-[#E3E0D8]">
          <Link to="/" className="min-w-0">
            <BrandLogo size="sm" showWordmark showTagline wordmarkClassName="font-display text-[13px] font-bold tracking-tight text-[#2F3E46] whitespace-nowrap" taglineClassName="mt-0.5 text-[9.5px] font-medium text-[#52796F] whitespace-nowrap" />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5">{renderNavLinks()}</div>

        <div className="border-t border-[#E3E0D8] p-4">
          <p className="truncate text-sm font-semibold text-[#1F2937]">{user.fullName}</p>
          <p className="truncate text-xs text-[#6B7280]">{roleLabel(user.role)}</p>
          <button
            onClick={handleLogout}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#E3E0D8] bg-white px-3 py-1.5 text-xs font-medium text-[#2F3E46] hover:bg-[#F2F0EC]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#1F2937]/40" onClick={() => setMobileOpen(false)} />
          <div className="relative flex w-72 max-w-[85vw] flex-col bg-white border-r border-[#E3E0D8] h-full z-10">
            <div className="flex h-16 items-center justify-between px-4 border-b border-[#E3E0D8]">
              <BrandLogo size="sm" showWordmark showTagline wordmarkClassName="font-display text-[13px] font-bold tracking-tight text-[#2F3E46] whitespace-nowrap" taglineClassName="mt-0.5 text-[9.5px] font-medium text-[#52796F] whitespace-nowrap" />
              <button onClick={() => setMobileOpen(false)} className="text-[#6B7280]" aria-label="Close navigation">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-5">{renderNavLinks(true)}</div>
            <div className="border-t border-[#E3E0D8] p-4">
              <p className="text-sm font-semibold text-[#1F2937]">{user.fullName}</p>
              <p className="text-xs text-[#6B7280]">{roleLabel(user.role)}</p>
              <button
                onClick={handleLogout}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#E3E0D8] px-3 py-2 text-xs font-medium text-[#2F3E46]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E3E0D8] bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="inline-flex lg:hidden items-center justify-center rounded-md border border-[#E3E0D8] p-1.5 text-[#2F3E46]"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-sm text-[#6B7280]">
              <span className="font-medium text-[#1F2937]">{roleLabel(user.role)} Workspace</span>
              <span className="hidden sm:inline mx-2">·</span>
              <span className="hidden sm:inline">One Nation, One Education</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton compact />
            <NotificationCenter />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto">{children}</main>
      </div>

      <OfflineBanner />
    </div>
  );
};
