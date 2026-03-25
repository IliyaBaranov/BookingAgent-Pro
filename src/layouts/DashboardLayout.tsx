import { Navigate, Outlet, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from '@/components/ui/sidebar';
import { NavLink as RouterNavLink } from '@/components/NavLink';
import { Stethoscope, CalendarDays, Settings, BarChart3, LogOut } from 'lucide-react';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import Footer from '@/components/Footer';
import { useToast } from '@/hooks/use-toast';
import { signOut } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

const navItems = [
  { titleKey: 'dashboard.services', url: '/dashboard/services', icon: Stethoscope },
  { titleKey: 'dashboard.bookings', url: '/dashboard/bookings', icon: CalendarDays },
  { titleKey: 'dashboard.analytics', url: '/dashboard/analytics', icon: BarChart3 },
  { titleKey: 'dashboard.settings', url: '/dashboard/settings', icon: Settings },
];

function DashboardSidebar() {
  const { t } = useTranslation();
  const { state } = useSidebar();
  const collapsed = state === 'collapsed';

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        <div className={`flex items-center gap-2 px-4 py-4 ${collapsed ? 'justify-center' : ''}`}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg gradient-bg">
            <span className="text-xs font-bold text-primary-foreground">B</span>
          </div>
          {!collapsed && <span className="font-display text-sm font-bold text-sidebar-foreground">BookingAgent</span>}
        </div>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map(item => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild>
                    <RouterNavLink to={item.url} end className="hover:bg-sidebar-accent" activeClassName="bg-sidebar-accent text-sidebar-primary font-medium">
                      <item.icon className="mr-2 h-4 w-4" />
                      {!collapsed && <span>{t(item.titleKey)}</span>}
                    </RouterNavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

const DashboardLayout = () => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { isAuthenticated, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">{t('common.loading')}</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 text-center">
        <div className="max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
          <h1 className="font-display text-2xl font-bold text-card-foreground">{t('dashboard.title')}</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Admin access is required for the dashboard. Sign in with a Supabase user whose
            `app_metadata.role` is set to `admin`.
          </p>
          <button
            onClick={() => {
              void signOut();
              toast({ title: t('auth.loggedOut') });
              window.location.href = '/login';
            }}
            className="mt-4 text-sm text-primary hover:underline"
          >
            {t('nav.logout')}
          </button>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    await signOut();
    toast({ title: t('auth.loggedOut') });
    window.location.href = '/';
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <DashboardSidebar />
        <div className="flex flex-1 flex-col">
          <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4">
            <div className="flex items-center gap-2">
              <SidebarTrigger />
              <h1 className="font-display text-lg font-semibold text-foreground">{t('dashboard.title')}</h1>
            </div>
            <div className="flex items-center gap-3">
              <LanguageSwitcher />
              <Link to="/" className="text-sm text-muted-foreground hover:text-foreground transition-colors">{t('nav.home')}</Link>
              <button onClick={handleLogout} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-destructive transition-colors">
                <LogOut size={14} /> {t('nav.logout')}
              </button>
            </div>
          </header>
          <main className="flex-1 overflow-auto p-6 bg-background">
            <Outlet />
          </main>
          <Footer />
        </div>
      </div>
    </SidebarProvider>
  );
};

export default DashboardLayout;
