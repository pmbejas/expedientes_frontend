"use client";

import React, { useState, useEffect } from "react";
import { AppSidebar } from "@/components/AppSidebar";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { motion } from "framer-motion";

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { user, isLoading } = useAuth();
    const router = useRouter();
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [isMobile, setIsMobile] = useState(false);

    // Auth protection (Client-side)
    // ideally middleware is better, but this works for now
    useEffect(() => {
        if (!isLoading && !user) {
            router.push("/login");
        }
    }, [user, isLoading, router]);


    // Responsive check
    useEffect(() => {
        const checkMobile = () => {
            const mobile = window.innerWidth < 768;
            setIsMobile(mobile);
            if (mobile) {
                setIsSidebarOpen(false);
            } else {
                setIsSidebarOpen(true);
            }
        };

        checkMobile();
        window.addEventListener('resize', checkMobile);
        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    if (isLoading) {
        return <div className="flex h-screen items-center justify-center">Cargando...</div>;
    }

    if (!user) return null;

    return (
        <div className="flex min-h-screen bg-background">
            <AppSidebar
                isOpen={isSidebarOpen}
                toggleSidebar={toggleSidebar}
                isMobile={isMobile}
            />

            <motion.main
                initial={false}
                animate={{
                    marginLeft: isMobile ? 0 : (isSidebarOpen ? 240 : 80),
                    width: isMobile ? "100%" : `calc(100% - ${isSidebarOpen ? 240 : 80}px)`
                }}
                transition={{ duration: 0.3, type: "spring", stiffness: 100, damping: 20 }}
                className="flex-1 min-h-screen flex flex-col"
            >
                <header className="h-16 border-b flex items-center justify-between px-6 sticky top-0 bg-background/80 backdrop-blur-md z-30">
                    <div className="flex items-center gap-4">
                        {isMobile && (
                            <Button variant="ghost" size="icon" onClick={toggleSidebar}>
                                <Menu size={20} />
                            </Button>
                        )}
                        <h1 className="text-lg font-semibold tracking-tight">Sistema de Control de Expedientes</h1>
                    </div>

                    <div className="flex items-center gap-4">
                        <ThemeSwitcher />
                    </div>
                </header>

                <div className="p-6 overflow-auto flex-1">
                    {children}
                </div>
            </motion.main>
        </div>
    );
}
