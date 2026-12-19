import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  ChevronDown,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  ShieldCheck,
  Users,
  X,
  Layers3,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Button } from './ui/button';
import { label } from '../types';
import { Failure } from './shared';

export function Layout() {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [profile, setProfile] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const links = [
    { to: '/dashboard', title: 'Dashboard', icon: LayoutDashboard },
    { to: '/incidents', title: 'Incidents', icon: ClipboardList },
    { to: '/analytics', title: 'Analytics', icon: BarChart3 },
    ...(user?.role !== 'REPORTER'
      ? [{ to: '/knowledge', title: 'Knowledge base', icon: BookOpen }]
      : []),
    ...(user?.role === 'ADMIN'
      ? [
          { to: '/users', title: 'User management', icon: Users },
          { to: '/audit', title: 'Audit log', icon: ShieldCheck },
        ]
      : []),
  ];
  const section =
    links.find((l) => location.pathname.startsWith(l.to))?.title ?? 'Workspace';
  async function signOut() {
    try {
      await logout();
      navigate('/login');
    } catch (e) {
      setError(e);
    }
  }
  return (
    <div className={'app-shell' + (collapsed ? ' collapsed' : '')}>
      {mobile && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className={'sidebar' + (mobile ? ' mobile-open' : '')}>
        <div className="brand">
          <div className="brand-mark">
            <Layers3 size={23} strokeWidth={2.3} />
          </div>
          <div className="brand-text">
            <strong>
              ResolveOps <span>AI</span>
            </strong>
            <small>Incident workspace</small>
          </div>
          <button
            className="mobile-close"
            onClick={() => setMobile(false)}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav aria-label="Main navigation">
          {links.map(({ to, title, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={title}
              onClick={() => setMobile(false)}
              className={({ isActive }) =>
                'nav-link' + (isActive ? ' active' : '')
              }
            >
              <Icon size={19} />
              <span>{title}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-status">
            <span className="status-dot" />
            <span>ResolveOps workspace</span>
          </div>
          <button
            className="collapse-button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <PanelLeftClose size={18} />
            <span>Collapse sidebar</span>
          </button>
        </div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="menu-button"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <Menu size={22} />
            </button>
            <Activity size={18} className="top-icon" />
            <span>Workspace</span>
            <span className="crumb-divider">/</span>
            <strong>{section}</strong>
          </div>
          <div className="profile-wrap">
            <button
              className="profile-button"
              onClick={() => setProfile(!profile)}
              aria-expanded={profile}
            >
              <span className="avatar">
                {user?.name.charAt(0).toUpperCase()}
              </span>
              <span className="profile-name">
                <strong>{user?.name}</strong>
                <small>{label(user?.role ?? '')}</small>
              </span>
              <ChevronDown size={16} />
            </button>
            {profile && (
              <div className="profile-menu">
                <div>{user?.email}</div>
                <Button variant="ghost" onClick={() => void signOut()}>
                  <LogOut size={16} /> Sign out
                </Button>
              </div>
            )}
          </div>
        </header>
        <main className="content">
          {error ? <Failure error={error} /> : null}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
