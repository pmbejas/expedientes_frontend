"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import axios from "axios";
import { Loader2, Search, Filter, ShieldAlert } from "lucide-react";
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
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";

export default function AuditPage() {
    const { user, token } = useAuth();
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(true);
    const [logs, setLogs] = useState<any[]>([]);
    const [pagination, setPagination] = useState({
        page: 1,
        totalPages: 1,
        totalLogs: 0
    });

    const [filters, setFilters] = useState({
        accion: "",
        entidad: "",
        search: ""
    });

    // Protect Route
    useEffect(() => {
        if (!isLoading && (!user || user.role !== "ADMIN")) {
            toast.error("Acceso denegado. Solo administradores.");
            router.push("/dashboard");
        }
    }, [user, isLoading, router]);

    const fetchLogs = async (page = 1) => {
        setIsLoading(true);
        try {
            const params = new URLSearchParams();
            params.append("page", page.toString());
            params.append("limit", "20");
            if (filters.accion && filters.accion !== "ALL") params.append("accion", filters.accion);
            if (filters.entidad && filters.entidad !== "ALL") params.append("entidad", filters.entidad);
            if (filters.search) params.append("search", filters.search);

            const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/audit-logs?${params.toString()}`);

            setLogs(response.data.logs);
            setPagination({
                page: response.data.currentPage,
                totalPages: response.data.pages,
                totalLogs: response.data.total
            });
        } catch (error) {
            console.error("Error fetching logs", error);
            toast.error("Error al cargar registros de auditoría");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (token && user?.role === "ADMIN") {
            fetchLogs(1);
        } else {
            // Let the protection effect handle redirect, but stop loading if user isn't admin
            if (user && user.role !== "ADMIN") setIsLoading(false);
        }
        // Initial load only if we have token
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token, user]); // Depend only on auth state initially

    // Handle filter changes
    const handleFilterChange = (key: string, value: string) => {
        setFilters(prev => ({ ...prev, [key]: value }));
    };

    const applyFilters = () => {
        fetchLogs(1);
    };

    const handlePageChange = (newPage: number) => {
        if (newPage >= 1 && newPage <= pagination.totalPages) {
            fetchLogs(newPage);
        }
    };

    if (!user || user.role !== "ADMIN") {
        return <div className="flex h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
    }

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Auditoría del Sistema</h2>
                <p className="text-muted-foreground">Registro detallado de acciones y cambios en la base de datos.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Filtros</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-4">
                    <div className="grid gap-2">
                        <Select value={filters.accion} onValueChange={(v) => handleFilterChange("accion", v)}>
                            <SelectTrigger>
                                <SelectValue placeholder="Acción (Todos)" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Todas</SelectItem>
                                <SelectItem value="CREATE">Creación (CREATE)</SelectItem>
                                <SelectItem value="UPDATE">Edición (UPDATE)</SelectItem>
                                <SelectItem value="DELETE">Eliminación (DELETE)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid gap-2">
                        <Input
                            placeholder="Entidad (ej: Expediente, Usuario)"
                            value={filters.entidad}
                            onChange={(e) => handleFilterChange("entidad", e.target.value)}
                        />
                    </div>
                    <div className="grid gap-2">
                        <Input
                            placeholder="Buscar en detalles..."
                            value={filters.search}
                            onChange={(e) => handleFilterChange("search", e.target.value)}
                        />
                    </div>
                    <Button onClick={applyFilters}>
                        <Search className="mr-2 h-4 w-4" /> Buscar
                    </Button>
                </CardContent>
            </Card>

            <div className="rounded-md border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Fecha</TableHead>
                            <TableHead>Usuario</TableHead>
                            <TableHead>Acción</TableHead>
                            <TableHead>Entidad</TableHead>
                            <TableHead>Detalles</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow>
                                <TableCell colSpan={5} className="h-24 text-center">
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin inline" /> Cargando...
                                </TableCell>
                            </TableRow>
                        ) : logs.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                                    No se encontraron registros.
                                </TableCell>
                            </TableRow>
                        ) : (
                            logs.map((log) => (
                                <TableRow key={log.id}>
                                    <TableCell className="font-medium whitespace-nowrap">
                                        {format(new Date(log.fecha), "dd/MM/yyyy HH:mm:ss")}
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-col">
                                            <span className="font-medium">{log.Usuario?.username || "Sistema/Desconocido"}</span>
                                            <span className="text-xs text-muted-foreground">IP: {log.ip || "N/A"}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium 
                                            ${log.accion === 'CREATE' ? 'bg-green-100 text-green-700' :
                                                log.accion === 'UPDATE' ? 'bg-blue-100 text-blue-700' :
                                                    'bg-red-100 text-red-700'}`}>
                                            {log.accion}
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        {log.entidad} <span className="text-xs text-muted-foreground">#{log.entidad_id}</span>
                                    </TableCell>
                                    <TableCell className="max-w-xs truncate" title={log.detalles}>
                                        <span className="text-xs font-mono text-muted-foreground">
                                            {log.detalles ? log.detalles.substring(0, 50) + (log.detalles.length > 50 ? "..." : "") : "-"}
                                        </span>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-end space-x-2 py-4">
                <div className="flex-1 text-sm text-muted-foreground">
                    Página {pagination.page} de {pagination.totalPages} ({pagination.totalLogs} registros)
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(pagination.page - 1)}
                    disabled={pagination.page <= 1 || isLoading}
                >
                    Anterior
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(pagination.page + 1)}
                    disabled={pagination.page >= pagination.totalPages || isLoading}
                >
                    Siguiente
                </Button>
            </div>
        </div>
    );
}
