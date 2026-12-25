import { LayoutDashboard, Bot, BookOpen, Bug, Timer, FileText, History, ChartNoAxesCombined, Bookmark, CalendarDays, Settings } from "lucide-react";

export const navigation = [
  { label: "Workspace", items: [
    { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard, available: true, description: "Your preparation overview." },
    { title: "Configure interview", href: "/interviews/new", icon: Bot, available: true, description: "Save a draft for AI-generated or curated practice." },
    { title: "Question Bank", href: "/question-bank", icon: BookOpen, available: true, description: "Manage curated questions with an administrator account." },
    { title: "Debugging Arena", href: "/debugging", icon: Bug, available: true, description: "Practice logical thinking and code correction." },
    { title: "Mock Interviews", href: "/mock-interviews", icon: Timer, available: false, description: "Prepare with realistic, timed interviews." },
    { title: "Resume Interview", href: "/resume-interview", icon: FileText, available: false, description: "Prepare for resume and project-based questions." },
  ] },
  { label: "Your progress", items: [
    { title: "Interview History", href: "/history", icon: History, available: true, description: "Review previous interview sessions." },
    { title: "Performance Analytics", href: "/analytics", icon: ChartNoAxesCombined, available: true, description: "Understand how your skills develop over time." },
    { title: "Bookmarks", href: "/bookmarks", icon: Bookmark, available: false, description: "Revisit saved interview questions." },
    { title: "Study Plan", href: "/study-plan", icon: CalendarDays, available: false, description: "Build a personalized practice routine." },
    { title: "Settings", href: "/settings", icon: Settings, available: true, description: "Manage your profile and preferences." },
  ] },
];

export const navigationItems = navigation.flatMap(group => group.items);
export const practiceFeatures = navigation[0].items.slice(1);
