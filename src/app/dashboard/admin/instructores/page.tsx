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
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

export default function InstructoresPage() {
    const [data, setData] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");

    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [currentId, setCurrentId] = useState<number | null>(null);

    // Form State
    const [formData, setFormData] = useState({
        nombre: "",
        apellido: "",
        iniciales: "",
        terminaciones: ""
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/instructores`);
            setData(res.data);
        } catch (error) {
            console.error(error);
            toast.error("Error al cargar instructores");
        } finally {
            setIsLoading(false);
        }
    };

    const handleOpenCreate = () => {
        setIsEditing(false);
        setCurrentId(null);
        setFormData({ nombre: "", apellido: "", iniciales: "", terminaciones: "" });
        setIsModalOpen(true);
    };

    const handleOpenEdit = (item: any) => {
        setIsEditing(true);
        setCurrentId(item.id);
        setFormData({
            nombre: item.nombre,
            apellido: item.apellido,
            iniciales: item.iniciales || "",
            terminaciones: item.terminaciones || ""
        });
        setIsModalOpen(true);
    };

    const handleDelete = async (id: number) => {
        if (!confirm("¿Eliminar este instructor?")) return;
        try {
            await axios.delete(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/instructores/${id}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
            });
            toast.success("Instructor eliminado");
            fetchData();
        } catch (error) {
            console.error(error);
            toast.error("Error al eliminar");
        }
    };

    const handleSubmit = async () => {
        try {
            const headers = { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` };
            const payload = { ...formData };
            if (isEditing && currentId) {
                await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/instructores/${currentId}`, payload, { headers });
                toast.success("Actualizado correctamente");
            } else {
                await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/instructores`, payload, { headers });
                toast.success("Creado correctamente");
            }
            setIsModalOpen(false);
            fetchData();
        } catch (error: any) {
            console.error(error);
            toast.error("Error al guardar");
        }
    };

    const filtered = data.filter(item =>
        item.apellido.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.nombre.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Administración de Instructores</CardTitle>
                        <CardDescription>Gestione el listado de instructores y sus asignaciones.</CardDescription>
                    </div>
                    <Button onClick={handleOpenCreate}>
                        <Plus className="mr-2 h-4 w-4" /> Nuevo Instructor
                    </Button>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center mb-4">
                        <Search className="mr-2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Buscar..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="max-w-sm"
                        />
                    </div>

                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Apellido</TableHead>
                                    <TableHead>Nombre</TableHead>
                                    <TableHead>Iniciales</TableHead>
                                    <TableHead>Terminaciones</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="h-24 text-center">Cargando...</TableCell>
                                    </TableRow>
                                ) : filtered.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="h-24 text-center">No encontrado.</TableCell>
                                    </TableRow>
                                ) : (
                                    filtered.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="font-medium">{item.apellido}</TableCell>
                                            <TableCell>{item.nombre}</TableCell>
                                            <TableCell>{item.iniciales}</TableCell>
                                            <TableCell>
                                                {item.terminaciones ? (
                                                    <div className="flex flex-wrap gap-1">
                                                        {item.terminaciones.split(',').map((t: string) => (
                                                            <Badge key={t} variant="secondary" className="px-1 py-0 text-[10px]">{t}</Badge>
                                                        ))}
                                                    </div>
                                                ) : <span className="text-muted-foreground">-</span>}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(item)}>
                                                        <Pencil className="h-4 w-4" />
                                                    </Button>
                                                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(item.id)}>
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
                        <DialogTitle>{isEditing ? "Editar Instructor" : "Nuevo Instructor"}</DialogTitle>
                        <DialogDescription>
                            Configure los datos personales y las terminaciones asignadas (separadas por coma).
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label>Nombre</Label>
                            <Input value={formData.nombre} onChange={(e) => setFormData({ ...formData, nombre: e.target.value })} />
                        </div>
                        <div className="grid gap-2">
                            <Label>Apellido</Label>
                            <Input value={formData.apellido} onChange={(e) => setFormData({ ...formData, apellido: e.target.value })} />
                        </div>
                        <div className="grid gap-2">
                            <Label>Iniciales</Label>
                            <Input value={formData.iniciales} onChange={(e) => setFormData({ ...formData, iniciales: e.target.value })} maxLength={5} />
                        </div>
                        <div className="grid gap-2">
                            <Label>Terminaciones (Ej: 1, 2, 3)</Label>
                            <Input
                                value={formData.terminaciones}
                                onChange={(e) => setFormData({ ...formData, terminaciones: e.target.value })}
                                placeholder="1,2,3"
                            />
                            <p className="text-xs text-muted-foreground">Terminaciones de DNI asignadas.</p>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
                        <Button onClick={handleSubmit}>Guardar</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
