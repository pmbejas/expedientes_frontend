"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
    ChevronLeft,
    ChevronRight,
    FolderOpen,
    Users,
    User,
    Briefcase,
    FileText,
    Gavel,
    Settings,
    Menu,
    Scale,
    LogOut,
    LayoutDashboard,
    ShieldAlert
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";

interface SidebarProps {
    isOpen: boolean;
    toggleSidebar: () => void;
    isMobile: boolean;
}

export function AppSidebar({ isOpen, toggleSidebar, isMobile }: SidebarProps) {
    const pathname = usePathname();
    const { logout, user } = useAuth();

    // Example grouping (Families) - effectively sections
    const menuGroups = [
        {
            title: "General",
            items: [
                { href: "/dashboard/expedientes", label: "Expedientes", icon: FolderOpen },
                { href: "/dashboard/circulacion", label: "Circulación", icon: FileText },

            ],
        },
        {
            title: "Sorteos",
            items: [
                { href: "/dashboard/sorteo", label: "Nuevo Sorteo", icon: Scale },
                { href: "/dashboard/sorteo/history", label: "Historial", icon: FileText },
            ],
        },
        {
            title: "Administración",
            items: [
                { href: "/dashboard/admin/usuarios", label: "Usuarios", icon: Users },
                { href: "/dashboard/admin/instructores", label: "Instructores", icon: Briefcase },
                { href: "/dashboard/admin/relatores", label: "Relatores", icon: Users },
                { href: "/dashboard/admin/juzgados", label: "Juzgados", icon: Gavel },
                { href: "/dashboard/admin/delitos", label: "Delitos", icon: FileText },
            ],
        },
    ];

    // Filter groups based on role
    const filteredMenuGroups = menuGroups.map(group => {
        // Clone group to avoid mutation
        const newGroup = { ...group, items: [...group.items] };
        const userRole = (user as any)?.rol || (user as any)?.role; // Handle potential inconsistency

        // 1. Hide Sorteos for Secretario
        if (group.title === "Sorteos" && userRole === 'SECRETARIO') {
            return null;
        }

        // 2. Hide Expedientes for Secretario (Only Circulacion allowed)
        if (group.title === "General" && userRole === 'SECRETARIO') {
            newGroup.items = newGroup.items.filter(item => item.label !== "Expedientes");
        }

        // 3. Hide Admin Group
        if (group.title === "Administración" && userRole !== 'ADMIN') {
            return null;
        }

        // 4. Hide Circulación for anyone who is NOT SECRETARIO
        if (group.title === "General" && userRole !== 'SECRETARIO') {
            newGroup.items = newGroup.items.filter(item => item.label !== "Circulación");
        }

        return newGroup;
    }).filter((g): g is NonNullable<typeof g> => Boolean(g));

    // Add Audit for Admins if they have access
    // This needs to find the group in the NEW filtered list
    if ((user as any)?.rol === 'ADMIN' || (user as any)?.role === 'ADMIN') {
        const adminGroup = filteredMenuGroups.find(g => g?.title === "Administración");
        if (adminGroup) {
            // Check if already exists to avoid dupes on re-renders if map wasn't clean (it is clean due to map above)
            if (!adminGroup.items.find(i => i.label === "Auditoría")) {
                adminGroup.items.push({ href: "/dashboard/auditoria", label: "Auditoría", icon: ShieldAlert });
            }
        }
    }

    return (
        <>
            <motion.aside
                initial={false}
                animate={{
                    width: isOpen ? 240 : 80,
                    transition: { duration: 0.3, type: "spring", stiffness: 100, damping: 20 }
                }}
                className={cn(
                    "fixed inset-y-0 left-0 z-40 flex flex-col border-r bg-card/80 backdrop-blur-md shadow-xl transition-all h-screen",
                    isMobile && !isOpen && "-translate-x-full",
                    isMobile && isOpen && "w-[240px] translate-x-0"
                )}
            >
                <div className="flex h-16 items-center justify-between px-4 border-b">
                    <AnimatePresence mode='wait'>
                        {isOpen ? (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="font-bold text-xl text-primary flex items-center gap-2 truncate"
                            >
                                <Gavel className="w-6 h-6" />
                                <span>Exp. Penal</span>
                            </motion.div>
                        ) : (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="mx-auto"
                            >
                                <Gavel className="w-6 h-6 text-primary" />
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {!isMobile && (
                        <Button variant="ghost" size="icon" onClick={toggleSidebar} className="hidden md:flex">
                            {isOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
                        </Button>
                    )}
                    {isMobile && (
                        <Button variant="ghost" size="icon" onClick={toggleSidebar}>
                            <ChevronLeft size={18} />
                        </Button>
                    )}
                </div>

                <div className="flex-1 overflow-y-auto py-4">
                    <nav className="space-y-6 px-2">
                        {filteredMenuGroups.map((group, idx) => (
                            <div key={idx}>
                                {isOpen && (
                                    <h4 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground animate-in fade-in duration-300">
                                        {group.title}
                                    </h4>
                                )}
                                <div className="space-y-1">
                                    {group.items.map((item) => {
                                        const Icon = item.icon;
                                        const isActive = pathname.startsWith(item.href);
                                        return (
                                            <Link
                                                key={item.href}
                                                href={item.href}
                                                className={cn(
                                                    "flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground",
                                                    isActive ? "bg-primary/10 text-primary" : "text-muted-foreground",
                                                    !isOpen && "justify-center px-2"
                                                )}
                                            >
                                                <Icon size={20} className={cn(isOpen && "mr-3")} />
                                                {isOpen && (
                                                    <motion.span
                                                        initial={{ opacity: 0, x: -10 }}
                                                        animate={{ opacity: 1, x: 0 }}
                                                        transition={{ duration: 0.2 }}
                                                    >
                                                        {item.label}
                                                    </motion.span>
                                                )}
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </nav>
                </div>

                <div className="p-4 border-t space-y-2">
                    <Link
                        href="/dashboard/perfil"
                        className={cn(
                            "flex items-center w-full rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground text-muted-foreground",
                            !isOpen && "justify-center px-0"
                        )}
                    >
                        <User size={20} className={cn(isOpen && "mr-3")} />
                        {isOpen && <span>Mi Perfil</span>}
                    </Link>
                    <Button
                        variant="ghost"
                        className={cn(
                            "w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive",
                            !isOpen && "justify-center px-0"
                        )}
                        onClick={() => logout()}
                    >
                        <LogOut size={20} className={cn(isOpen && "mr-3")} />
                        {isOpen && <span>Cerrar Sesión</span>}
                    </Button>
                    {isOpen && user && (
                        <div className="mt-2 flex items-center gap-3 px-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-xs font-bold">
                                {(user.username || user.email || user.nombre || "U").charAt(0).toUpperCase()}
                            </div>
                            <div className="flex flex-col overflow-hidden">
                                <span className="truncate text-sm font-medium">{user.username || user.email || user.nombre || "Usuario"}</span>
                                <span className="truncate text-xs text-muted-foreground">{user.role}</span>
                            </div>
                        </div>
                    )}
                </div>
            </motion.aside>

            {/* Mobile Overlay */}
            {isMobile && isOpen && (
                <div
                    className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm"
                    onClick={toggleSidebar}
                />
            )}
        </>
    );
}
