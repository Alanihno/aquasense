import { useState, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { 
  Droplets, LayoutDashboard, BarChart3, Bell, Settings, 
  HelpCircle, LogOut, Sun, Moon, Menu, X, ChevronRight, 
  User, MessageSquare, Calculator 
} from "lucide-react";
import { useTheme } from "@/lib/ThemeContext";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import dashboardBg from "@/assets/dashboard-bg.jpg";
import type { ReactNode } from "react";

const DashboardLayout = ({ children }: { children: ReactNode }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { theme, toggle } = useTheme();
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  // Конфигурация навигации
  const navItems = useMemo(() => [
    { icon: LayoutDashboard, label: t("sidebar.fields"), path: "/dashboard" },
    { icon: MessageSquare, label: "Чат фермеров", path: "/chat" },
    { icon: Calculator, label: "Калькулятор", path: "/dashboard/calculator" },
    { icon: BarChart3, label: t("sidebar.analytics"), path: "/dashboard/analytics" },
    { icon: Bell, label: t("sidebar.alerts"), path: "/dashboard/alerts" },
    { icon: User, label: t("sidebar.profile"), path: "/dashboard/profile" },
    { icon: Settings, label: t("sidebar.settings"), path: "/dashboard/settings" },
    { icon: HelpCircle, label: t("sidebar.support"), path: "/dashboard/support" },
  ], [t]);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const activeItem = navItems.find(item => item.path === location.pathname);

  return (
    <div className="min-h-screen flex bg-background relative overflow-hidden font-sans">
      {/* Слой заднего фона */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <img 
          src={dashboardBg} 
          alt="" 
          className="w-full h-full scale-110 object-cover opacity-25 saturate-[0.8] dark:opacity-15" 
        />
        <div className="absolute inset-0 bg-gradient-to-br from-background/60 via-background/80 to-background dark:from-background/50 dark:via-background/70 dark:to-background" />
      </div>

      {/* Оверлей для мобилки */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden transition-opacity" 
          onClick={() => setSidebarOpen(false)} 
        />
      )}

      {/* Боковая панель (Sidebar) */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 flex flex-col 
        bg-card/70 backdrop-blur-xl border-r border-border/50
        transition-transform duration-300 ease-in-out lg:translate-x-0
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
      `}>
        {/* Логотип */}
        <div className="flex items-center gap-3 px-6 h-16 border-b border-border/50">
          <div className="bg-primary/20 p-1.5 rounded-lg">
            <Droplets className="h-6 w-6 text-primary" />
          </div>
          <span className="font-bold text-xl tracking-tight text-gradient">Dropwise</span>
        </div>

        {/* Навигация */}
        <nav className="flex-1 py-6 px-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200
                  ${isActive 
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-[1.02]" 
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"}
                `}
              >
                <item.icon className={`h-5 w-5 ${isActive ? "text-primary-foreground" : "text-primary"}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Нижний блок управления */}
        <div className="p-4 border-t border-border/50 space-y-2 bg-muted/30">
          <LanguageSwitcher />
          
          <button 
            onClick={toggle} 
            className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-muted hover:text-foreground w-full transition-colors"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {theme === "dark" ? t("sidebar.light") : t("sidebar.dark")}
          </button>

          <button 
            onClick={handleLogout} 
            className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm text-destructive hover:bg-destructive/10 w-full transition-colors"
          >
            <LogOut className="h-4 w-4" /> {t("nav.logout")}
          </button>
        </div>
      </aside>

      {/* Основная рабочая область */}
      <div className="flex-1 lg:ml-64 relative z-10 flex flex-col min-h-screen">
        {/* Хедер */}
        <header className="sticky top-0 z-30 h-16 bg-background/40 backdrop-blur-md border-b border-border/50 flex items-center justify-between px-4 lg:px-8">
          <div className="flex items-center gap-4">
            <button 
              className="lg:hidden p-2 rounded-xl hover:bg-muted transition-colors" 
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            
            {/* Хлебные крошки / Breadcrumbs */}
            <div className="flex items-center gap-2 text-[11px] uppercase font-bold tracking-[0.15em] text-muted-foreground/80">
              <Link to="/dashboard" className="hover:text-primary transition-colors">{t("sidebar.home")}</Link>
              {location.pathname !== "/dashboard" && (
                <>
                  <ChevronRight className="h-3 w-3 opacity-50" />
                  <span className="text-foreground">{activeItem?.label || "Детали"}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Уведомления */}
            <Link to="/dashboard/alerts" className="relative p-2.5 rounded-full hover:bg-muted transition-all">
              <Bell className="h-5 w-5 text-muted-foreground" />
              <span className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full bg-destructive border-2 border-background animate-pulse" />
            </Link>

            {/* Профиль */}
            <Link 
              to="/dashboard/profile" 
              className="group flex items-center gap-2 p-1 pr-3 rounded-full bg-muted/50 hover:bg-muted transition-all border border-transparent hover:border-primary/20"
            >
              <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold shadow-inner">
                {user?.name?.charAt(0).toUpperCase() || "U"}
              </div>
              <span className="text-sm font-medium hidden sm:inline-block">{user?.name || "User"}</span>
            </Link>
          </div>
        </header>

        {/* Контент страницы */}
        <main className="p-4 lg:p-8 animate-in fade-in duration-500">
          {children}
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;