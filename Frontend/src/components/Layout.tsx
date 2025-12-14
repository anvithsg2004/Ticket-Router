import { ReactNode, useEffect, useState } from "react";
import Navigation from "@/components/Navigation";

interface LayoutProps {
  children: ReactNode;
  isMockMode?: boolean;
}

const Layout = ({ children, isMockMode }: LayoutProps) => {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 16);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-bg-soft">
      <header 
        className={`
          sticky top-0 z-50 glass-nav transition-all duration-300 ease-out
          ${isScrolled ? 'nav-compact shadow-md' : 'nav-default shadow-sm'}
        `}
      >
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">Ticket Router</h1>
              <span className="h-1.5 w-1.5 rounded-full bg-accent-primary animate-pulse" />
            </div>
            
            <div className="hidden md:block flex-1 max-w-md">
              <Navigation />
            </div>
            
            <div className="flex items-center gap-3">
              {isMockMode && (
                <span className="rounded-full bg-accent-primary/10 border border-accent-primary/20 px-3 py-1 text-xs font-medium text-accent-primary animate-pulse">
                  Mock mode
                </span>
              )}
            </div>
          </div>
          
          {/* Mobile nav */}
          <div className="md:hidden mt-4 pb-4">
            <Navigation />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-12 animate-in fade-in duration-500">
        {children}
      </main>
    </div>
  );
};

export default Layout;
