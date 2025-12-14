import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

const Navigation = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { label: 'New Ticket', path: '/' },
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'How it works', path: '/how' },
  ];

  return (
    <nav className="flex items-center gap-1 rounded-full border border-border bg-card p-1 shadow-sm">
      {navItems.map((item) => {
        const isActive = location.pathname === item.path;
        return (
          <Button
            key={item.path}
            variant="ghost"
            size="sm"
            onClick={() => navigate(item.path)}
            aria-current={isActive ? 'page' : undefined}
            className={`
              rounded-full px-4 py-1.5 text-sm font-medium
              transition-all duration-200 ease-out
              hover:shadow-sm hover:-translate-y-[1px]
              ${
                isActive
                  ? 'bg-accent-primary-soft text-accent-primary border border-accent-200 shadow-sm relative after:absolute after:bottom-0 after:left-1/2 after:-translate-x-1/2 after:w-4 after:h-0.5 after:bg-accent-primary after:rounded-full'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50'
              }
            `}
          >
            {item.label}
          </Button>
        );
      })}
    </nav>
  );
};

export default Navigation;
