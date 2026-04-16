import { SidebarProvider, useSidebar } from "../context/SidebarContext";
import { PermissionProvider } from "../context/PermissionContext";
import { Outlet } from "react-router";
import AppHeader from "./AppHeader";
import Backdrop from "./Backdrop";
import AppSidebar from "./AppSidebar";

const LayoutContent: React.FC = () => {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();

  return (
    <div className="h-screen overflow-hidden xl:flex">
      <div>
        <AppSidebar />
        <Backdrop />
      </div>
      <div
        className={`flex flex-col flex-1 min-w-0 overflow-hidden transition-all duration-300 ease-in-out ${
          isExpanded || isHovered ? "lg:ml-[290px] lg:max-w-[calc(100vw-290px)]" : "lg:ml-[90px] lg:max-w-[calc(100vw-90px)]"
        } ${isMobileOpen ? "ml-0" : ""}`}
      >
        <AppHeader />
        <div className="flex-1 min-h-0 overflow-auto p-4 max-w-(--breakpoint-2xl) md:p-6">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

const AppLayout: React.FC = () => {
  return (
    <PermissionProvider>
      <SidebarProvider>
        <LayoutContent />
      </SidebarProvider>
    </PermissionProvider>
  );
};

export default AppLayout;
