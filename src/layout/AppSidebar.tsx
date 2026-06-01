import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";

// Assume these icons are imported from an icon library
import {
  ChevronDownIcon,
  DocsIcon,
  GridIcon,
  HorizontaLDots,
  StoreIcon,
  UserIcon,
  ProfileIcon,
  SettingsIcon,
  SyncIcon,
  ReportsIcon
  // ScreenIcon,
  // ContentIcon,
  // PlaylistIcon,
  // MasterIcon
} from "../icons";
import { useSidebar } from "../context/SidebarContext";
import useModulePermissions from "../hooks/useModulePermissions";
import SidebarWidget from "./SidebarWidget";

type NavItem = {
  name: string;
  icon: React.ReactNode;
  path?: string;
  subItems?: { name: string; path: string; pro?: boolean; new?: boolean }[];
};

const navItems: NavItem[] = [
  {
    icon: <GridIcon />,
    name: "Dashboard",
    subItems: [
      { name: "Home", path: "/", pro: false },
      { name: "Sales", path: "/graphs/top-10-overall-sales", pro: false },
    ],
  },
  
  {
    icon: <DocsIcon />,
    name: "Planning & Estimates",
    subItems: [
      { name: "Planned GCs and Sales", path: "/planning-estimates/planned-gcs-sales", pro: false },
    ],
  },
  {
    icon: <ReportsIcon />,
    name: "Reports",
    path: "/reports",
  },
  {
    icon: <DocsIcon />,
    name: "Custom Reports",
    path: "/custom-reports",
  },
  {
    icon: <SyncIcon />,
    name: "Parsing & Syncing",
    subItems: [
      { name: "STLD Parsing", path: "/stld-parsing", pro: false },
      { name: "SOS Parsing", path: "/sos-parsing", pro: false },
      { name: "Sales Register Calculation", path: "/sales-register-calculation", pro: false },
      { name: "Product Mix Calculation", path: "/product-mix-calculation", pro: false },
      { name: "Re-Parse STLD", path: "/re-parse-stld", pro: false },
      { name: "Recalculate Reports", path: "/recalculate-reports", pro: false },
    ],
  },
  {
    icon: <StoreIcon />,
    name: "Stores",
    path: "/master/stores",
  },
  {
    icon: <UserIcon />,
    name: "Users & Modules",
    subItems: [
      { name: "Users", path: "/users", pro: false },
      { name: "Modules", path: "/modules", pro: false },
    ],
  },
];

const othersItems: NavItem[] = [
  {
    icon: <ProfileIcon />,
    name: "Edit Profile",
    path: "/profile",
  },
  {
    icon: <SettingsIcon />,
    name: "Account Settings",
    path: "/account-settings",
  },
];

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const location = useLocation();
  const { canView: canViewStores } = useModulePermissions("stores");
  const { canView: canViewScreens } = useModulePermissions("screens");
  const { canView: canViewContent } = useModulePermissions("contents");
  const { canView: canViewPlaylists } = useModulePermissions("playlists");
  const { canView: canViewSchedules } = useModulePermissions("schedules");
  const { canView: canViewUsers } = useModulePermissions("users");
  const { canView: canViewModules } = useModulePermissions(["modules", "module"]);
  const { canView: canViewPlannedSales } = useModulePermissions(["plannedsales", "planned_sales", "plannedgcssales"]);
  const { canView: canViewScreenOrientation } = useModulePermissions(["screenorientation", "screenorientations"]);
  const { canView: canViewSizeSpecification } = useModulePermissions(["sizespecification", "sizespecifications"]);
  const canViewModulesMenu = canViewModules || canViewUsers;

  const [openSubmenu, setOpenSubmenu] = useState<{
    type: "main" | "others";
    index: number;
  } | null>(null);
  const [subMenuHeight, setSubMenuHeight] = useState<Record<string, number>>(
    {}
  );
  const subMenuRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // const isActive = (path: string) => location.pathname === path;
  const isActive = useCallback(
    (path: string) => location.pathname === path,
    [location.pathname]
  );

  useEffect(() => {
    let submenuMatched = false;
    ["main", "others"].forEach((menuType) => {
      const items = menuType === "main" ? navItems : othersItems;
      items.forEach((nav, index) => {
        if (nav.subItems) {
          nav.subItems.forEach((subItem) => {
            if (isActive(subItem.path)) {
              setOpenSubmenu({
                type: menuType as "main" | "others",
                index,
              });
              submenuMatched = true;
            }
          });
        }
      });
    });

    if (!submenuMatched) {
      setOpenSubmenu(null);
    }
  }, [location, isActive]);

  useEffect(() => {
    if (openSubmenu !== null) {
      const key = `${openSubmenu.type}-${openSubmenu.index}`;
      if (subMenuRefs.current[key]) {
        setSubMenuHeight((prevHeights) => ({
          ...prevHeights,
          [key]: subMenuRefs.current[key]?.scrollHeight || 0,
        }));
      }
    }
  }, [openSubmenu]);

  const handleSubmenuToggle = (index: number, menuType: "main" | "others") => {
    setOpenSubmenu((prevOpenSubmenu) => {
      if (
        prevOpenSubmenu &&
        prevOpenSubmenu.type === menuType &&
        prevOpenSubmenu.index === index
      ) {
        return null;
      }
      return { type: menuType, index };
    });
  };

  const canViewPath = useCallback((path: string) => {
    const map: Record<string, boolean> = {
      "/stores": canViewStores,
      "/master/stores": canViewStores,
      "/screens": canViewScreens,
      "/content": canViewContent,
      "/playlists": canViewPlaylists,
      "/schedules": canViewSchedules,
      "/users": canViewUsers,
      "/modules": canViewModulesMenu,
      "/planning-estimates/planned-gcs-sales": canViewPlannedSales,
      "/screen-orientation": canViewScreenOrientation,
      "/size-specification": canViewSizeSpecification,
    };

    if (path in map) {
      return map[path];
    }

    return true;
  }, [canViewContent, canViewModulesMenu, canViewPlannedSales, canViewPlaylists, canViewSchedules, canViewScreenOrientation, canViewScreens, canViewSizeSpecification, canViewStores, canViewUsers]);

  const filteredNavItems = navItems
    .map((item) => {
      if (item.subItems?.length) {
        const filteredSubItems = item.subItems.filter((subItem) => canViewPath(subItem.path));
        if (!filteredSubItems.length) return null;
        return { ...item, subItems: filteredSubItems };
      }

      if (item.path && !canViewPath(item.path)) {
        return null;
      }

      return item;
    })
    .filter(Boolean) as NavItem[];

  const renderMenuItems = (items: NavItem[], menuType: "main" | "others") => (
    <ul className="flex flex-col gap-4">
      {items.map((nav, index) => (
        <li key={nav.name}>
          {nav.subItems ? (
            <button
              onClick={() => handleSubmenuToggle(index, menuType)}
              className={`menu-item group ${
                openSubmenu?.type === menuType && openSubmenu?.index === index
                  ? "menu-item-active"
                  : "menu-item-inactive"
              } cursor-pointer ${
                !isExpanded && !isHovered
                  ? "lg:justify-center"
                  : "lg:justify-start"
              }`}
            >
              <span
                className={`menu-item-icon-size  ${
                  openSubmenu?.type === menuType && openSubmenu?.index === index
                    ? "menu-item-icon-active"
                    : "menu-item-icon-inactive"
                }`}
              >
                {nav.icon}
              </span>
              {(isExpanded || isHovered || isMobileOpen) && (
                <span className="menu-item-text">{nav.name}</span>
              )}
              {(isExpanded || isHovered || isMobileOpen) && (
                <ChevronDownIcon
                  className={`ml-auto w-5 h-5 transition-transform duration-200 ${
                    openSubmenu?.type === menuType &&
                    openSubmenu?.index === index
                      ? "rotate-180 text-brand-500"
                      : ""
                  }`}
                />
              )}
            </button>
          ) : (
            nav.path && (
              <Link
                to={nav.path}
                className={`menu-item group ${
                  isActive(nav.path) ? "menu-item-active" : "menu-item-inactive"
                }`}
              >
                <span
                  className={`menu-item-icon-size ${
                    isActive(nav.path)
                      ? "menu-item-icon-active"
                      : "menu-item-icon-inactive"
                  }`}
                >
                  {nav.icon}
                </span>
                {(isExpanded || isHovered || isMobileOpen) && (
                  <span className="menu-item-text">{nav.name}</span>
                )}
              </Link>
            )
          )}
          {nav.subItems && (isExpanded || isHovered || isMobileOpen) && (
            <div
              ref={(el) => {
                subMenuRefs.current[`${menuType}-${index}`] = el;
              }}
              className="overflow-hidden transition-all duration-300"
              style={{
                height:
                  openSubmenu?.type === menuType && openSubmenu?.index === index
                    ? `${subMenuHeight[`${menuType}-${index}`]}px`
                    : "0px",
              }}
            >
              <ul className="mt-2 space-y-1 ml-9">
                {nav.subItems.map((subItem) => (
                  <li key={subItem.name}>
                    <Link
                      to={subItem.path}
                      className={`menu-dropdown-item ${
                        isActive(subItem.path)
                          ? "menu-dropdown-item-active"
                          : "menu-dropdown-item-inactive"
                      }`}
                    >
                      {subItem.name}
                      <span className="flex items-center gap-1 ml-auto">
                        {subItem.new && (
                          <span
                            className={`ml-auto ${
                              isActive(subItem.path)
                                ? "menu-dropdown-badge-active"
                                : "menu-dropdown-badge-inactive"
                            } menu-dropdown-badge`}
                          >
                            new
                          </span>
                        )}
                        {subItem.pro && (
                          <span
                            className={`ml-auto ${
                              isActive(subItem.path)
                                ? "menu-dropdown-badge-active"
                                : "menu-dropdown-badge-inactive"
                            } menu-dropdown-badge`}
                          >
                            pro
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <aside
      className={`fixed mt-16 flex flex-col lg:mt-0 top-0 px-5 left-0 bg-white dark:bg-gray-900 dark:border-gray-800 text-gray-900 h-screen transition-all duration-300 ease-in-out z-50 border-r border-gray-200 
        ${
          isExpanded || isMobileOpen
            ? "w-[290px]"
            : isHovered
            ? "w-[290px]"
            : "w-[90px]"
        }
        ${isMobileOpen ? "translate-x-0" : "-translate-x-full"}
        lg:translate-x-0`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={`py-8 flex ${
          !isExpanded && !isHovered ? "lg:justify-center" : "justify-start"
        }`}
      >
        <Link to="/">
          {isExpanded || isHovered || isMobileOpen ? (
            <div className="flex gap-2 justify-start items-center">
              <img
                className="dark:hidden"
                src="/images/logo/logo.png"
                alt="Logo"
                width={60}
                height={60}
              />
              <img
                className="hidden dark:block"
                src="/images/logo/logo.png"
                alt="Logo"
                width={60}
                height={60}
              />
              <p>
                <span className="text-lg font-bold text-gray-900 dark:text-gray-100">CPRPL</span>
              </p>
            </div>
          ) : (
            <img
              src="/images/logo/logo.png"
              alt="Logo"
              width={32}
              height={32}
            />
          )}
        </Link>
      </div>
      <div className="flex flex-col overflow-y-auto duration-300 ease-linear no-scrollbar">
        <nav className="mb-6">
          <div className="flex flex-col gap-4">
            <div>
              <h2
                className={`mb-4 text-xs uppercase flex leading-[20px] text-gray-400 ${
                  !isExpanded && !isHovered
                    ? "lg:justify-center"
                    : "justify-start"
                }`}
              >
                {isExpanded || isHovered || isMobileOpen ? (
                  "Menu"
                ) : (
                  <HorizontaLDots className="size-6" />
                )}
              </h2>
              {renderMenuItems(filteredNavItems, "main")}
            </div>
            <div className="">
              <h2
                className={`mb-4 text-xs uppercase flex leading-[20px] text-gray-400 ${
                  !isExpanded && !isHovered
                    ? "lg:justify-center"
                    : "justify-start"
                }`}
              >
                {isExpanded || isHovered || isMobileOpen ? (
                  "Others"
                ) : (
                  <HorizontaLDots />
                )}
              </h2>
              {renderMenuItems(othersItems, "others")}
            </div>
          </div>
        </nav>
        {isExpanded || isHovered || isMobileOpen ? <SidebarWidget /> : null}
      </div>
    </aside>
  );
};

export default AppSidebar;
