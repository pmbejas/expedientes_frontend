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
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";

export default function JuzgadosPage() {
    const [data, setData] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [currentId, setCurrentId] = useState<number | null>(null);

    const [formData, setFormData] = useState({ nombre: "" });

    useEffect(() => { fetchData(); }, []);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/juzgados`);
            setData(res.data);
        } catch (error) {
            console.error(error);
            toast.error("Error al cargar juzgados");
        } finally {
            setIsLoading(false);
        }
    };

    const handleOpenCreate = () => {
        setIsEditing(false);
        setCurrentId(null);
        setFormData({ nombre: "" });
        setIsModalOpen(true);
    };

    const handleOpenEdit = (item: any) => {
        setIsEditing(true);
        setCurrentId(item.id);
        setFormData({ nombre: item.nombre });
        setIsModalOpen(true);
    };

    const handleDelete = async (id: number) => {
        if (!confirm("¿Eliminar este juzgado?")) return;
        try {
            await axios.delete(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/juzgados/${id}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
            });
            toast.success("Eliminado");
            fetchData();
        } catch (error) {
            console.error(error);
            toast.error("Error al eliminar");
        }
    };

    const handleSubmit = async () => {
        try {
            const headers = { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` };
            if (isEditing && currentId) {
                await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/juzgados/${currentId}`, formData, { headers });
                toast.success("Actualizado");
            } else {
                await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/juzgados`, formData, { headers });
                toast.success("Creado");
            }
            setIsModalOpen(false);
            fetchData();
        } catch (error) {
            console.error(error);
            toast.error("Error al guardar");
        }
    };

    const filtered = data.filter(item =>
        item.nombre.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Administración de Juzgados</CardTitle>
                        <CardDescription>Gestione el listado de juzgados de origen.</CardDescription>
                    </div>
                    <Button onClick={handleOpenCreate}>
                        <Plus className="mr-2 h-4 w-4" /> Nuevo Juzgado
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
                                    <TableHead>Nombre del Juzgado</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={2} className="h-24 text-center">Cargando...</TableCell>
                                    </TableRow>
                                ) : filtered.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={2} className="h-24 text-center">No encontrado.</TableCell>
                                    </TableRow>
                                ) : (
                                    filtered.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="font-medium">{item.nombre}</TableCell>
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
                        <DialogTitle>{isEditing ? "Editar Juzgado" : "Nuevo Juzgado"}</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label>Nombre</Label>
                            <Input value={formData.nombre} onChange={(e) => setFormData({ ...formData, nombre: e.target.value })} />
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
