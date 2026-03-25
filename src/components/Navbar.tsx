import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from './LanguageSwitcher';
import { Button } from './ui/button';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/components/AuthProvider';
import { signOut } from '@/lib/api';

const Navbar = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const handleLogout = async () => {
    await signOut();
    toast({ title: t('auth.loggedOut') });
    window.location.href = '/';
  };

  const isDashboard = location.pathname.startsWith('/dashboard');
  if (isDashboard) return null;

  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-card/80 backdrop-blur-md">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg gradient-bg">
            <span className="text-sm font-bold text-primary-foreground">B</span>
          </div>
          <span className="font-display text-lg font-bold text-foreground">BookingAgent Pro</span>
        </Link>

        {/* Desktop */}
        <div className="hidden items-center gap-4 md:flex">
          <Link to="/" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">{t('nav.home')}</Link>
          <Link to="/#services" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">{t('nav.services')}</Link>
          <LanguageSwitcher />
          {isAuthenticated ? (
            <>
              <Link to="/dashboard/services"><Button size="sm" variant="outline">{t('nav.dashboard')}</Button></Link>
              <Button size="sm" variant="ghost" onClick={handleLogout}>{t('nav.logout')}</Button>
            </>
          ) : (
            <Link to="/login"><Button size="sm">{t('nav.login')}</Button></Link>
          )}
        </div>

        {/* Mobile toggle */}
        <button className="md:hidden text-foreground" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="border-t border-border bg-card p-4 md:hidden">
          <div className="flex flex-col gap-3">
            <Link to="/" onClick={() => setMenuOpen(false)} className="text-sm font-medium text-foreground">{t('nav.home')}</Link>
            <Link to="/#services" onClick={() => setMenuOpen(false)} className="text-sm font-medium text-foreground">{t('nav.services')}</Link>
            <LanguageSwitcher />
            {isAuthenticated ? (
              <>
                <Link to="/dashboard/services" onClick={() => setMenuOpen(false)}><Button size="sm" variant="outline" className="w-full">{t('nav.dashboard')}</Button></Link>
                <Button size="sm" variant="ghost" onClick={handleLogout}>{t('nav.logout')}</Button>
              </>
            ) : (
              <Link to="/login" onClick={() => setMenuOpen(false)}><Button size="sm" className="w-full">{t('nav.login')}</Button></Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
