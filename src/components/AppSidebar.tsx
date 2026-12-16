import { Users, LogOut, Kanban, PhoneCall, Contact, Workflow, Settings2, Flag, BarChart } from "lucide-react";
import logo from "@/assets/logo.png";
import { MARCA } from "@/config/marca";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";

// Item ativo em destaque com brilho, rótulos de seção em caixa alta. ativo em ciano com brilho, rótulos de seção em caixa alta.
const itemClass =
  "h-10 gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-foreground transition-all duration-200 [&>svg]:size-[18px] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:[&>svg]:text-primary data-[active=true]:bg-primary data-[active=true]:font-semibold data-[active=true]:text-primary-foreground data-[active=true]:shadow-glow data-[active=true]:hover:bg-primary data-[active=true]:hover:text-primary-foreground data-[active=true]:[&>svg]:text-primary-foreground group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:!size-10 group-data-[collapsible=icon]:!p-[11px]";
const subItemClass =
  "h-9 gap-3 rounded-lg px-3 text-sm text-sidebar-foreground/80 transition-colors [&>svg]:size-4 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-primary/15 data-[active=true]:font-semibold data-[active=true]:text-primary data-[active=true]:hover:bg-primary/20";
const labelClass = "px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70";

export function AppSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAdmin, permissions, signOut, user } = useAuth();
  const isActive = (url: string, prefix?: string) => location.pathname === url || (!!prefix && location.pathname.startsWith(prefix));
  const navItem = (title: string, url: string, Icon: typeof Users, prefix?: string) => (
    <SidebarMenuItem key={url}>
      <SidebarMenuButton className={itemClass} isActive={isActive(url, prefix)} onClick={() => navigate(url)} tooltip={title}>
        <Icon />
        <span>{title}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
  const vendasVisible = isAdmin || permissions.includes("vendas");

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border p-4 lg:px-5 lg:py-5 group-data-[collapsible=icon]:px-2 group-data-[collapsible=icon]:py-4">
        <div className="flex items-center gap-3">
          <div className="mx-auto flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary/10 group-data-[collapsible=icon]:h-9 group-data-[collapsible=icon]:w-9">
            <img src={logo} alt={MARCA.nome} className="h-8 w-8 rounded-md object-cover" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
            <span className="font-display text-lg font-bold leading-tight text-foreground">{MARCA.nome}</span>
            <span className="truncate text-xs text-muted-foreground">{MARCA.subtitulo}</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent className="px-1 py-2 group-data-[collapsible=icon]:overflow-y-auto group-data-[collapsible=icon]:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {vendasVisible && (
          <SidebarGroup>
            <SidebarGroupLabel className={labelClass}>Vendas</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {navItem("Funil", "/vendas", Kanban, "/vendas/negocio")}
                {navItem("Atividades", "/vendas/atividades", PhoneCall)}
                {navItem("Pessoas", "/vendas/pessoas", Contact)}
                {navItem("Pré-vendas", "/vendas/relatorio", BarChart)}
                {isAdmin && navItem("Automações", "/vendas/automacoes", Workflow)}
                {navItem("Configurações", "/vendas/configuracoes", Settings2)}
                {isAdmin && navItem("Virada", "/vendas/virada", Flag)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
        {isAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel className={labelClass}>Administração</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {navItem("Usuários", "/admin/users", Users)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-3 group-data-[collapsible=icon]:p-2">
        <div className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-xs text-muted-foreground group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1 group-data-[collapsible=icon]:px-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold uppercase text-primary">
            {(user?.email ?? "?").slice(0, 2)}
          </div>
          <span className="truncate flex-1 group-data-[collapsible=icon]:hidden">{user?.email}</span>
          <button onClick={signOut} className="rounded-md p-1.5 transition-colors hover:bg-sidebar-accent hover:text-foreground" title="Sair">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
