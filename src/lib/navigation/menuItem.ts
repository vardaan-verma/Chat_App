import { MenuItemProps } from "@/types/menuItems";
import { IndianRupee, MessageSquare, Settings, User } from "lucide-react";

export const menuItems: MenuItemProps[] = [
  { name: "Chats", href: "/chats", icon: MessageSquare },
  { name: "Payments", href: "/payments", icon: IndianRupee },
  { name: "Profile", href: "/profile", icon: User },
  { name: "Settings", href: "/settings", icon: Settings },
];
