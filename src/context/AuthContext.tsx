"use client";

import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";
import { jwtDecode } from "jwt-decode";
import { toast } from "sonner";

interface User {
    id: number;
    username?: string;
    email?: string;
    nombre?: string;
    role: string;
    // Add other fields as needed
}

interface AuthContextType {
    user: User | null;
    token: string | null;
    login: (token: string, userData: User) => void;
    logout: () => void;
    isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// 30 minutes in milliseconds
const INACTIVITY_TIMEOUT = 30 * 60 * 1000;

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const router = useRouter();

    // Ref to store the timeout ID so we can clear it
    const activityTimerRef = useRef<NodeJS.Timeout | null>(null);

    const logout = useCallback((reason?: string) => {
        setToken(null);
        setUser(null);
        localStorage.removeItem("expedientes_penal_token");
        localStorage.removeItem("expedientes_penal_user");
        delete axios.defaults.headers.common["Authorization"];

        // Clear timer on logout
        if (activityTimerRef.current) {
            clearTimeout(activityTimerRef.current);
            activityTimerRef.current = null;
        }

        router.push("/login");
        if (reason) {
            toast.info(reason);
        } else {
            toast.info("Sesión cerrada");
        }
    }, [router]);

    const resetActivityTimer = useCallback(() => {
        if (!token) return;

        if (activityTimerRef.current) {
            clearTimeout(activityTimerRef.current);
        }

        activityTimerRef.current = setTimeout(() => {
            logout("Sesión expirada por inactividad (30 min)");
        }, INACTIVITY_TIMEOUT);
    }, [token, logout]);

    useEffect(() => {
        const storedToken = localStorage.getItem("expedientes_penal_token");
        const storedUser = localStorage.getItem("expedientes_penal_user");

        if (storedToken && storedUser) {
            try {
                // Validate token expiration if possible
                const decoded: any = jwtDecode(storedToken);
                if (decoded.exp * 1000 < Date.now()) {
                    logout("Su sesión ha expirado");
                } else {
                    setToken(storedToken);
                    // Normalize user from storage
                    const rawUser = JSON.parse(storedUser);
                    const normalizedUser: User = {
                        ...rawUser,
                        role: rawUser.role || rawUser.rol || ""
                    };
                    setUser(normalizedUser);
                    axios.defaults.headers.common["Authorization"] = `Bearer ${storedToken}`;
                }
            } catch (error) {
                console.error("Invalid token", error);
                logout();
            }
        }
        setIsLoading(false);
    }, [logout]);

    // Setup activity listeners
    useEffect(() => {
        if (!token) return;

        // Start timer immediately upon login/load
        resetActivityTimer();

        const events = [
            "mousedown",
            "mousemove",
            "keydown",
            "scroll",
            "touchstart"
        ];

        const handleUserActivity = () => {
            resetActivityTimer();
        };

        // Add listeners
        events.forEach(event => {
            window.addEventListener(event, handleUserActivity);
        });

        // Cleanup
        return () => {
            if (activityTimerRef.current) {
                clearTimeout(activityTimerRef.current);
            }
            events.forEach(event => {
                window.removeEventListener(event, handleUserActivity);
            });
        };
    }, [token, resetActivityTimer]);

    const login = (newToken: string, userData: any) => {
        // Normalize user object to ensure 'role' is present
        const newUser: User = {
            ...userData,
            role: userData.rol || userData.role || ""
        };

        setToken(newToken);
        setUser(newUser);
        localStorage.setItem("expedientes_penal_token", newToken);
        localStorage.setItem("expedientes_penal_user", JSON.stringify(newUser));
        axios.defaults.headers.common["Authorization"] = `Bearer ${newToken}`;

        if (newUser.role === 'SECRETARIO') {
            router.push("/dashboard/circulacion");
        } else {
            router.push("/dashboard/expedientes");
        }
        toast.success(`Bienvenido, ${newUser.nombre || newUser.username || "Usuario"}`);
    };

    return (
        <AuthContext.Provider value={{ user, token, login, logout, isLoading }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}
