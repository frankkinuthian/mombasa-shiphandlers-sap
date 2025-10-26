export type NavItem = {
  title: string;
  href: string;
  icon?: React.ReactNode;
};

export const dashboardNav: NavItem[] = [
  { title: "Overview", href: "/dashboard" },
  { title: "Automations", href: "/dashboard/automations" },
  { title: "Logs", href: "/dashboard/logs" },
  { title: "Settings", href: "/dashboard/settings" },
];
