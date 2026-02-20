"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";

export default function UsuariosPage() {
    const [usuarios, setUsuarios] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [jueces, setJueces] = useState<any[]>([]);

    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [currentUser, setCurrentUser] = useState<any>(null);

    // Form State
    const [formData, setFormData] = useState({
        nombre: "",
        email: "",
        password: "",
        rol: "INSTRUCTOR",
        vocalia_id: ""
    });

    useEffect(() => {
        fetchUsuarios();
        fetchCatalogs();
    }, []);

    const fetchCatalogs = async () => {
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/jueces`);
            setJueces(res.data);
        } catch (error) {
            console.error("Error fetching catalogs", error);
        }
    };

    const fetchUsuarios = async () => {
        setIsLoading(true);
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/usuarios`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
            });
            setUsuarios(res.data);
        } catch (error) {
            console.error(error);
            toast.error("Error al cargar usuarios");
        } finally {
            setIsLoading(false);
        }
    };

    const handleOpenCreate = () => {
        setIsEditing(false);
        setCurrentUser(null);
        setFormData({
            nombre: "",
            email: "",
            password: "",
            rol: "INSTRUCTOR",
            vocalia_id: ""
        });
        setIsModalOpen(true);
    };

    const handleOpenEdit = (user: any) => {
        setIsEditing(true);
        setCurrentUser(user);
        setFormData({
            nombre: user.nombre,
            email: user.email,
            password: "", // Password empty on edit
            rol: user.rol,
            vocalia_id: user.vocalia_id ? user.vocalia_id.toString() : ""
        });
        setIsModalOpen(true);
    };

    const handleDelete = async (id: number) => {
        if (!confirm("¿Está seguro de eliminar este usuario?")) return;
        try {
            await axios.delete(`${process.env.NEXT_PUBLIC_API_URL}/usuarios/${id}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
            });
            toast.success("Usuario eliminado");
            fetchUsuarios();
        } catch (error) {
            console.error(error);
            toast.error("Error al eliminar usuario");
        }
    };

    const handleSubmit = async () => {
        try {
            // Validation: Secretario must have vocalia
            if (formData.rol === 'SECRETARIO' && !formData.vocalia_id) {
                return toast.error("El rol 'Secretario' requiere asignar una Vocalía obligatoriamente.");
            }

            const payload = { ...formData };
            if (payload.vocalia_id === "") (payload as any).vocalia_id = null;

            // On edit, if password empty, don't send it (handled by backend but good to be clear)
            if (isEditing && !payload.password) {
                delete (payload as any).password;
            }

            if (isEditing) {
                await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/usuarios/${currentUser.id}`, payload, {
                    headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
                });
                toast.success("Usuario actualizado");
            } else {
                await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/usuarios`, payload, {
                    headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
                });
                toast.success("Usuario creado");
            }
            setIsModalOpen(false);
            fetchUsuarios();
        } catch (error: any) {
            console.error(error);
            toast.error(error.response?.data?.error || "Error al guardar");
        }
    };

    const filteredUsers = usuarios.filter(u =>
        u.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.email.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Gestión de Usuarios</CardTitle>
                        <CardDescription>Administre los usuarios del sistema y sus roles.</CardDescription>
                    </div>
                    <Button onClick={handleOpenCreate}>
                        <Plus className="mr-2 h-4 w-4" /> Nuevo Usuario
                    </Button>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center mb-4">
                        <Search className="mr-2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Buscar por nombre o email..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="max-w-sm"
                        />
                    </div>

                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Nombre</TableHead>
                                    <TableHead>Email</TableHead>
                                    <TableHead>Rol</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center">Cargando...</TableCell>
                                    </TableRow>
                                ) : filteredUsers.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center">No hay usuarios encontrados.</TableCell>
                                    </TableRow>
                                ) : (
                                    filteredUsers.map((user) => (
                                        <TableRow key={user.id}>
                                            <TableCell className="font-medium">{user.nombre}</TableCell>
                                            <TableCell>{user.email}</TableCell>
                                            <TableCell>
                                                <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2">
                                                    {user.rol}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(user)}>
                                                        <Pencil className="h-4 w-4" />
                                                    </Button>
                                                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(user.id)}>
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{isEditing ? "Editar Usuario" : "Nuevo Usuario"}</DialogTitle>
                        <DialogDescription>Complete los datos del usuario. La contraseña es opcional al editar.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="nombre">Nombre Completo</Label>
                            <Input
                                id="nombre"
                                value={formData.nombre}
                                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="password">Contraseña</Label>
                            <Input
                                id="password"
                                type="password"
                                placeholder={isEditing ? "(Sin cambios)" : "Ingrese contraseña"}
                                value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="rol">Rol</Label>
                            <Select
                                value={formData.rol}
                                onValueChange={(val) => setFormData({ ...formData, rol: val })}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Seleccione Rol" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ADMIN">Administrador</SelectItem>
                                    <SelectItem value="INSTRUCTOR">Instructor</SelectItem>
                                    <SelectItem value="SECRETARIO">Secretario</SelectItem>
                                    <SelectItem value="JUEZ">Juez</SelectItem>
                                    <SelectItem value="RELATOR">Relator</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {formData.rol === 'SECRETARIO' && (
                            <div className="grid gap-2 animate-in fade-in slide-in-from-top-2">
                                <Label htmlFor="vocalia">Vocalía Asignada (Juez)</Label>
                                <Select
                                    value={formData.vocalia_id}
                                    onValueChange={(val) => setFormData({ ...formData, vocalia_id: val })}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Seleccione Juez / Vocalía" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {jueces.map((j) => (
                                            <SelectItem key={j.id} value={j.id.toString()}>
                                                {j.apellido}, {j.nombre}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <p className="text-xs text-muted-foreground">
                                    Determina qué expedientes podrá ver y gestionar.
                                </p>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
                        <Button onClick={handleSubmit}>{isEditing ? "Actualizar" : "Crear"}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
