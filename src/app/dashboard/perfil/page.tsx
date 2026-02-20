"use client";

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import axios from "axios";
import { User, Lock, Mail, BadgeCheck, Shield } from "lucide-react";

export default function ProfilePage() {
    const { user } = useAuth();
    const [isLoading, setIsLoading] = useState(false);
    const [passwords, setPasswords] = useState({
        current: "",
        new: "",
        confirm: ""
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPasswords({
            ...passwords,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (passwords.new !== passwords.confirm) {
            toast.error("Las nuevas contraseñas no coinciden");
            return;
        }

        if (passwords.new.length < 6) {
            toast.error("La nueva contraseña debe tener al menos 6 caracteres");
            return;
        }

        setIsLoading(true);
        try {
            await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/auth/change-password`, {
                oldPassword: passwords.current,
                newPassword: passwords.new
            });

            toast.success("Contraseña actualizada correctamente");
            setPasswords({ current: "", new: "", confirm: "" });
        } catch (error: any) {
            console.error(error);
            toast.error(error.response?.data?.error || "Error al cambiar la contraseña");
        } finally {
            setIsLoading(false);
        }
    };

    if (!user) return null;

    return (
        <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
            <h2 className="text-3xl font-bold tracking-tight">Mi Perfil</h2>

            <div className="grid gap-6 md:grid-cols-2">
                {/* USER INFO CARD */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <BadgeCheck className="h-5 w-5 text-primary" />
                            Información Personal
                        </CardTitle>
                        <CardDescription>Datos de tu cuenta de usuario</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground uppercase flex items-center gap-1">
                                <User className="h-3 w-3" /> Nombre de Usuario
                            </Label>
                            <div className="font-medium text-lg">{user.username}</div>
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground uppercase flex items-center gap-1">
                                <Mail className="h-3 w-3" /> Email
                            </Label>
                            <div className="font-medium">{user.email || "No registrado"}</div>
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground uppercase flex items-center gap-1">
                                <Shield className="h-3 w-3" /> Rol
                            </Label>
                            <div className="font-medium bg-secondary text-secondary-foreground inline-block px-2 py-1 rounded-md text-sm">
                                {user.role || (user as any).rol}
                            </div>
                        </div>
                        {(user as any).vocalia_id && (
                            <div className="space-y-1">
                                <Label className="text-xs text-muted-foreground uppercase">Vocalía Asignada</Label>
                                <div className="font-medium">ID: {(user as any).vocalia_id}</div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* CHANGE PASSWORD CARD */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Lock className="h-5 w-5 text-primary" />
                            Seguridad
                        </CardTitle>
                        <CardDescription>Actualizar contraseña de acceso</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="current">Contraseña Actual</Label>
                                <Input
                                    id="current"
                                    name="current"
                                    type="password"
                                    value={passwords.current}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="new">Nueva Contraseña</Label>
                                <Input
                                    id="new"
                                    name="new"
                                    type="password"
                                    value={passwords.new}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="confirm">Confirmar Nueva Contraseña</Label>
                                <Input
                                    id="confirm"
                                    name="confirm"
                                    type="password"
                                    value={passwords.confirm}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                            <Button type="submit" className="w-full" disabled={isLoading}>
                                {isLoading ? "Actualizando..." : "Cambiar Contraseña"}
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
