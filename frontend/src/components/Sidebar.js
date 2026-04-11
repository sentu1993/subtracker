import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
import { LayoutDashboard, Users, GitCompareArrows, TrendingUp, FileText, Trophy, Menu, Sun, Moon, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import axios from "axios";

const LOGO_URL = "https://static.prod-images.emergentagent.com/jobs/29ea7212-7619-4f90-a47f-771c1f12b47f/images/4c62b70a7d5b4ef0d67c7219b1a937474ac29df7ea1347d6c9451b4c1d3a98fe.png";

const navItems = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/accounts", label: "Accounts", icon: Users },
  { path: "/compare", label: "Compare", icon: GitCompareArrows },
  { path: "/analytics", label: "Analytics", icon: TrendingUp },
  { path: "/content", label: "Content", icon: FileText },
  { path: "/leaderboard", label: "Leaderboard", icon: Trophy },
];

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

function SidebarContent({ onNavClick }) {
  const { theme, setTheme } = useTheme();
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    setResetting(true);
    try {
      await axios.delete(`${API}/reset`);
      toast.success("All data cleared");
      setResetOpen(false);
      window.location.href = "/";
    } catch { toast.error("Reset failed"); }
    setResetting(false);
  };

  return (
    <div className="flex flex-col h-full" data-testid="sidebar-content">
      <div className="p-6 flex items-center gap-3">
        <img src={LOGO_URL} alt="SubTracker" className="h-8 w-8" />
        <span className="text-xl font-black tracking-tighter text-foreground">SubTracker</span>
      </div>
      <Separator />
      <nav className="flex-1 p-4 space-y-1" data-testid="sidebar-nav">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/"}
            onClick={onNavClick}
            data-testid={`nav-${item.label.toLowerCase()}`}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors duration-200 ${
                isActive
                  ? "text-[#FF6719] bg-[#FF6719]/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`
            }
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="p-4 border-t border-border space-y-2">
        <Dialog open={resetOpen} onOpenChange={setResetOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm" className="w-full justify-start gap-3 text-red-500 hover:text-red-400 hover:bg-red-500/10" data-testid="hard-reset-btn">
              <RotateCcw className="h-4 w-4" /> Hard Reset
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-sm" data-testid="reset-dialog">
            <DialogHeader>
              <DialogTitle>Reset All Data</DialogTitle>
              <DialogDescription>This will permanently delete all tracked newsletters, posts, and insights for this browser. This cannot be undone.</DialogDescription>
            </DialogHeader>
            <div className="flex gap-3 mt-4">
              <Button variant="outline" className="flex-1 rounded-sm" onClick={() => setResetOpen(false)}>Cancel</Button>
              <Button className="flex-1 rounded-sm bg-red-600 hover:bg-red-700 text-white" onClick={handleReset} disabled={resetting} data-testid="confirm-reset-btn">
                {resetting ? "Clearing..." : "Delete Everything"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        <Button
          variant="ghost"
          size="sm"
          data-testid="theme-toggle-btn"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {theme === "dark" ? "Light Mode" : "Dark Mode"}
        </Button>
      </div>
    </div>
  );
}

export default function Sidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <aside
        className="hidden md:flex fixed left-0 top-0 h-screen w-64 flex-col border-r border-border bg-card z-30"
        data-testid="desktop-sidebar"
      >
        <SidebarContent />
      </aside>

      <div className="md:hidden fixed top-0 inset-x-0 h-14 border-b border-border bg-card flex items-center px-4 z-40">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" data-testid="mobile-menu-btn">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0" aria-describedby={undefined}>
            <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
            <SidebarContent onNavClick={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>
        <img src={LOGO_URL} alt="SubTracker" className="h-6 w-6 ml-3" />
        <span className="ml-2 font-bold text-sm text-foreground">SubTracker</span>
      </div>
    </>
  );
}
