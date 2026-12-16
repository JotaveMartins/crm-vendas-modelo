import { useState } from "react";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";

interface DashboardLayoutProps {
  children: React.ReactNode;
  title: string;
}

const CHAVE_MENU = "crm.menu.aberto";

export function DashboardLayout({ children, title }: DashboardLayoutProps) {
  // Menu lateral aberto ou só com ícones, lembrado entre as telas e as visitas.
  const [aberto, setAberto] = useState(() => localStorage.getItem(CHAVE_MENU) !== "0");
  const mudar = (o: boolean) => { setAberto(o); localStorage.setItem(CHAVE_MENU, o ? "1" : "0"); };
  return (
    <SidebarProvider open={aberto} onOpenChange={mudar}>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-4 border-b border-border/60 bg-background/80 px-6 backdrop-blur-xl">
          <SidebarTrigger className="text-muted-foreground hover:text-foreground" title={aberto ? "Recolher o menu (Ctrl+B)" : "Expandir o menu (Ctrl+B)"} />
          <h1 className="font-display text-base font-semibold text-foreground">{title}</h1>
        </header>
        <main className="relative min-w-0 flex-1 overflow-auto p-6">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-glow" />
          <div className="relative animate-fade-in">{children}</div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
