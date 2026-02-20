"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { format } from "date-fns";
import { Plus, Search, Filter, Printer, ArrowDownToLine, Loader2 } from "lucide-react";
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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { ExpedienteActions } from "@/components/expedientes/ExpedienteActions";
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
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuCheckboxItem,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { X, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/context/AuthContext";

export default function ExpedientesPage() {
    const { user } = useAuth();
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [isSelectionLoaded, setIsSelectionLoaded] = useState(false);
    const [isReceiving, setIsReceiving] = useState(false);
    const [expedientes, setExpedientes] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    // Pagination State
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 25,
        totalItems: 0,
        totalPages: 0
    });

    // Form Filter State (Input values)
    const [filters, setFilters] = useState({
        search: "",
        estado_actual_id: "todos",
        instructor_id: "todos",
        relator_id: "todos", // Can be "todos", "con_relator", "sin_relator", or ID
        fecha_desde: "",
        fecha_hasta: "",
        es_unipersonal: false,
        juez_unipersonal_id: "todos",
        con_proyecto: "todos"
    });

    // Active Filters (Applied to query)
    const [activeFilters, setActiveFilters] = useState({
        search: "",
        estado_actual_id: "todos",
        instructor_id: "todos",
        relator_id: "todos",
        fecha_desde: "",
        fecha_hasta: "",
        es_unipersonal: false,
        juez_unipersonal_id: "todos",
        con_proyecto: "todos"
    });

    // Sorting State: Array of { field: string, direction: 'asc' | 'desc' }
    // We'll support combining sorts, but UI-wise a prioritized list is complex.
    // Let's start with a simpler "Primary Sort" for now, or a list if requested "combinar".
    // "combinar los ordenamientos" -> Primary, Secondary?
    // Let's implement a list of active sorts.
    const [sortConfig, setSortConfig] = useState<{ field: string, direction: 'asc' | 'desc' }[]>([
        { field: 'fecha_estado', direction: 'desc' } // Default
    ]);

    // Catalogs State
    const [catalogs, setCatalogs] = useState({
        estados: [] as any[],
        instructores: [] as any[],
        relatores: [] as any[],
        jueces: [] as any[]
    });

    const router = useRouter();

    useEffect(() => {
        if (!isLoading && user?.role === 'SECRETARIO') {
            router.push('/dashboard/circulacion');
            return; // Stop execution
        }

        fetchCatalogs();
        // Load Selection from Session Storage
        const saved = sessionStorage.getItem('exp_selected_ids');
        if (saved) {
            try {
                setSelectedIds(JSON.parse(saved));
            } catch (e) { console.error("Error parsing saved selection", e); }
        }
        setIsSelectionLoaded(true);
    }, [user, isLoading, router]);

    // Save Selection to Session Storage
    useEffect(() => {
        if (isSelectionLoaded) {
            sessionStorage.setItem('exp_selected_ids', JSON.stringify(selectedIds));
        }
    }, [selectedIds, isSelectionLoaded]);

    // Effect triggers on pagination changes or when activeFilters are updated (via "Filtrar" button)
    useEffect(() => {
        fetchExpedientes();
    }, [pagination.page, pagination.limit, activeFilters, sortConfig]);

    const fetchCatalogs = async () => {
        try {
            const [estadosRes, instructoresRes, relatoresRes, juecesRes] = await Promise.all([
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/estados`),
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/instructores`),
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/relatores`),
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/jueces`)
            ]);
            setCatalogs({
                estados: estadosRes.data,
                instructores: instructoresRes.data,
                relatores: relatoresRes.data,
                jueces: juecesRes.data
            });
        } catch (error) {
            console.error("Error fetching catalogs", error);
            // Optionally set empty arrays or retry logic
        }
    };

    const fetchExpedientes = async () => {
        setIsLoading(true);
        try {
            // Build orderBy param: "field:dir,field2:dir"
            const orderByStr = sortConfig.map(s => `${s.field}:${s.direction}`).join(',');

            const params = {
                page: pagination.page,
                limit: pagination.limit,
                search: activeFilters.search,
                estado_actual_id: activeFilters.estado_actual_id !== "todos" ? activeFilters.estado_actual_id : undefined,
                instructor_id: activeFilters.instructor_id !== "todos" ? activeFilters.instructor_id : undefined,
                relator_id: activeFilters.relator_id === "con_relator" ? "con_relator" :
                    activeFilters.relator_id === "sin_relator" ? "sin_relator" :
                        activeFilters.relator_id !== "todos" ? activeFilters.relator_id : undefined,
                fecha_desde: activeFilters.fecha_desde || undefined,
                fecha_hasta: activeFilters.fecha_hasta || undefined,
                es_unipersonal: activeFilters.es_unipersonal || undefined,
                es_unipersonal: activeFilters.es_unipersonal || undefined,
                juez_unipersonal_id: activeFilters.juez_unipersonal_id !== "todos" ? activeFilters.juez_unipersonal_id : undefined,
                con_proyecto: activeFilters.con_proyecto !== "todos" ? activeFilters.con_proyecto : undefined,
                orderBy: orderByStr
            };

            const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/expedientes`, { params });

            if (response.data.expedientes) {
                setExpedientes(response.data.expedientes);
                // Do NOT reset selection on new data to allow cross-page selection
                setPagination(prev => ({
                    ...prev,
                    totalItems: response.data.totalItems,
                    totalPages: response.data.totalPages
                }));
            } else {
                setExpedientes(Array.isArray(response.data) ? response.data : []);
            }
        } catch (error) {
            console.error("Error fetching expedientes:", error);
            toast.error("Error al cargar los expedientes");
            setExpedientes([]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleFilterChange = (key: string, value: string | boolean) => {
        setFilters(prev => ({ ...prev, [key]: value }));
    };

    const applyFilters = () => {
        setPagination(prev => ({ ...prev, page: 1 }));
        setActiveFilters(filters);
        setIsFilterOpen(false);
    };

    // Incremental Search (Debounced)
    useEffect(() => {
        const timer = setTimeout(() => {
            if (filters.search !== activeFilters.search) {
                setActiveFilters(prev => ({ ...prev, search: filters.search }));
                setPagination(prev => ({ ...prev, page: 1 }));
            }
        }, 500); // 500ms delay

        return () => clearTimeout(timer);
    }, [filters.search, activeFilters.search]);

    const clearFilters = () => {
        const resetFilters = {
            search: "",
            estado_actual_id: "todos",
            instructor_id: "todos",
            relator_id: "todos",
            fecha_desde: "",
            fecha_hasta: "",
            es_unipersonal: false,
            juez_unipersonal_id: "todos"
        };
        setFilters(resetFilters);
        setActiveFilters(resetFilters);
        setPagination(prev => ({ ...prev, page: 1 }));
        setIsFilterOpen(false);
    };

    // Sorting Helper
    const toggleSort = (field: string) => {
        setSortConfig(current => {
            const existingIdx = current.findIndex(s => s.field === field);
            if (existingIdx >= 0) {
                // Toggle direction or remove if it's the only one?
                // Let's just toggle direction for simplicity in this interaction
                const newSort = [...current];
                newSort[existingIdx].direction = newSort[existingIdx].direction === 'asc' ? 'desc' : 'asc';
                return newSort;
            } else {
                // Add to start (primary sort)
                return [{ field, direction: 'asc' }, ...current];
            }
        });
    };

    // Reset Sort
    const clearSort = () => {
        setSortConfig([{ field: 'fecha_estado', direction: 'desc' }]);
    };

    const removeFilter = (key: string) => {
        let defaultVal: string | boolean = "";
        if (key.includes("id") || key === "estado_actual_id") defaultVal = "todos";
        if (key === "es_unipersonal") defaultVal = false;
        const newFilters = { ...activeFilters, [key]: defaultVal };
        const newFormFilters = { ...filters, [key]: defaultVal };

        setActiveFilters(newFilters);
        setFilters(newFormFilters);
        setPagination(prev => ({ ...prev, page: 1 }));
    };

    // Helper to see if any filter is active (excluding search if we treat it separate, but here it's together)
    // Actually, design request: "search bar alone at top", "filters in modal".
    // So Search should probably AUTO-APPLY on enter? Yes, I added onKeyDown.
    // The Modal Apply button applies the rest.
    const hasActiveFilters = () => {
        return (
            activeFilters.estado_actual_id !== "todos" ||
            activeFilters.instructor_id !== "todos" ||
            activeFilters.relator_id !== "todos" ||
            activeFilters.fecha_desde !== "" ||
            activeFilters.fecha_hasta !== "" ||
            activeFilters.es_unipersonal ||
            activeFilters.juez_unipersonal_id !== "todos"
        );
    };

    const statusColor = (statusName: string) => {
        const s = (statusName || "").toLowerCase();
        const textColor = "text-blue-950 dark:text-blue-50 font-bold";

        if (s.includes("ingresado")) return `bg-blue-200 ${textColor} dark:bg-blue-900/60`;
        if (s.includes("resolver")) return "bg-orange-600 text-white dark:bg-orange-700 font-bold border border-orange-700 shadow-sm";
        if (s.includes("resuelto")) return `bg-green-200 ${textColor} dark:bg-green-900/60`;
        if (s.includes("circulando")) return `bg-purple-200 ${textColor} dark:bg-purple-900/60`;
        if (s.includes("devuelto")) return `bg-gray-200 ${textColor} dark:bg-gray-900/60`;

        return `bg-gray-100 ${textColor}`;
    };

    // Helper to get friendly name for active badges
    const getFilterLabel = (key: string, value: string | boolean) => {
        if (key === 'estado_actual_id') {
            // ensure value is string for comparison or cast
            const sVal = value.toString();
            const item = catalogs.estados.find(e => e.id.toString() === sVal);
            return item ? `Estado: ${item.nombre}` : `Estado: ${sVal}`;
        }
        // ... rest logic handles specific keys ...
        if (key === 'instructor_id') {
            const item = catalogs.instructores.find(e => e.id.toString() === value);
            return item ? `Inst: ${item.apellido}` : value;
        }
        if (key === 'relator_id') {
            if (value === 'con_relator') return 'Con Relator';
            if (value === 'sin_relator') return 'Sin Relator';
            const item = catalogs.relatores.find(e => e.id.toString() === value);
            return item ? `Rel: ${item.apellido}` : value;
        }
        if (key === 'fecha_desde' && typeof value === 'string') return `Desde: ${format(new Date(value), 'dd/MM/yyyy')}`;
        if (key === 'fecha_hasta' && typeof value === 'string') return `Hasta: ${format(new Date(value), 'dd/MM/yyyy')}`;
        if (key === 'es_unipersonal') return 'Es Unipersonal';
        if (key === 'juez_unipersonal_id') {
            const item = catalogs.jueces.find(e => e.id.toString() === value);
            return item ? `Juez Unip.: ${item.apellido}` : value;
        }
        return value;
    };

    // --- MASS SELECTION LOGIC ---
    const toggleSelect = (id: number) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const toggleSelectAll = () => {
        const selectableExpedientes = expedientes.filter(e => e.can_receive);
        const selectableIds = selectableExpedientes.map(e => e.id);

        // Check if all *currently visible/selectable* items are already in the selection set
        const allVisibleSelected = selectableIds.length > 0 && selectableIds.every(id => selectedIds.includes(id));

        if (allVisibleSelected) {
            // Unselect ONLY the visible ones (keep others from other pages)
            setSelectedIds(prev => prev.filter(id => !selectableIds.includes(id)));
        } else {
            // Add ONLY the missing visible ones (keep others)
            const missingIds = selectableIds.filter(id => !selectedIds.includes(id));
            setSelectedIds(prev => [...prev, ...missingIds]);
        }
    };

    const handleMassReceive = async () => {
        if (selectedIds.length === 0) return;
        setIsReceiving(true);
        try {
            await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/circulacion/reingreso-masivo`, {
                expediente_ids: selectedIds,
                observacion: "Recepción Masiva por Usuario"
            });
            toast.success(`${selectedIds.length} expedientes recibidos correctamente.`);
            setSelectedIds([]);
            fetchExpedientes();
        } catch (error: any) {
            console.error(error);
            toast.error(error.response?.data?.error || "Error al recibir expedientes.");
        } finally {
            setIsReceiving(false);
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* --- MASS ACTION BAR --- */}
            {selectedIds.length > 0 && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-foreground text-background px-6 py-3 rounded-full shadow-xl flex items-center gap-4 animate-in slide-in-from-bottom-10 fade-in duration-300">
                    <span className="font-semibold text-sm">{selectedIds.length} seleccionados</span>
                    {(user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN' || user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN') && (
                        <Button
                            size="sm"
                            variant="secondary"
                            className="gap-2 font-bold hover:bg-emerald-500 hover:text-white transition-colors"
                            onClick={handleMassReceive}
                            disabled={isReceiving}
                        >
                            {isReceiving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowDownToLine className="h-4 w-4" />}
                            Recibir en Secretaría
                        </Button>
                    )}
                    <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-background"
                        onClick={() => setSelectedIds([])}
                    >
                        Cancelar
                    </Button>
                </div>
            )}
            <Card>
                <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
                    <div className="space-y-1.5">
                        <CardTitle>Listado de Causas</CardTitle>
                        <CardDescription>
                            Visualice y gestione los expedientes ingresados al sistema.
                        </CardDescription>
                    </div>
                    <Link href="/dashboard/expedientes/new">
                        <Button>
                            <Plus className="mr-2 h-4 w-4" /> Nuevo Expediente
                        </Button>
                    </Link>
                </CardHeader>
                <CardContent>
                    {/* Top Bar: Search + Filter Button */}
                    <div className="flex flex-col gap-4 mb-6">
                        <div className="flex gap-2">
                            <div className="relative flex-1">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Buscar por carátula o número..."
                                    className="pl-8"
                                    value={filters.search} // Controlled by form filters
                                    onChange={(e) => {
                                        // Update search immediately in state
                                        const val = e.target.value;
                                        setFilters(prev => ({ ...prev, search: val }));
                                        // Optionally auto-search on type or debounced?
                                        // User asked to "separate" search. Let's make it auto-search or enter.
                                        // For now, let's keep it require "Filtrar" OR Enter.
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            setActiveFilters(prev => ({ ...prev, search: filters.search }));
                                            setPagination(prev => ({ ...prev, page: 1 }));
                                        }
                                    }}
                                />
                            </div>

                            {/* Sort Button */}
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="outline" className="gap-2">
                                        <ArrowUpDown size={16} />
                                        Orden
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-[200px]">
                                    <DropdownMenuLabel>Ordenar por</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    {[
                                        { label: 'Ingreso', field: 'fecha_ingreso' },
                                        { label: 'Fecha Estado', field: 'fecha_estado' },
                                        { label: 'Relator', field: 'relator' },
                                        { label: 'Estado', field: 'estado' },
                                        { label: 'Carátula', field: 'caratula' }
                                    ].map((opt) => {
                                        const currentSort = sortConfig.find(s => s.field === opt.field);
                                        return (
                                            <DropdownMenuItem key={opt.field} onClick={() => toggleSort(opt.field)} className="justify-between">
                                                {opt.label}
                                                {currentSort && (
                                                    currentSort.direction === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
                                                )}
                                            </DropdownMenuItem>
                                        )
                                    })}
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem onClick={clearSort} className="text-destructive focus:text-destructive">
                                        Restablecer Orden
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>

                            <Dialog open={isFilterOpen} onOpenChange={setIsFilterOpen}>
                                <DialogTrigger asChild>
                                    <Button variant="outline" className="gap-2 relative">
                                        <Filter size={16} />
                                        Filtros
                                        {hasActiveFilters() && (
                                            <span className="absolute -top-1 -right-1 flex h-3 w-3">
                                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                                                <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
                                            </span>
                                        )}
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="sm:max-w-[500px]">
                                    <DialogHeader>
                                        <DialogTitle>Filtros Avanzados</DialogTitle>
                                        <DialogDescription>
                                            Refine su búsqueda utilizando los siguientes criterios.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <div className="grid gap-4 py-4">

                                        <div className="space-y-2">
                                            <span className="text-sm font-medium">Estado</span>
                                            <Select
                                                value={filters.estado_actual_id}
                                                onValueChange={(val) => handleFilterChange("estado_actual_id", val)}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Seleccione un estado" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="todos">Todos</SelectItem>
                                                    {catalogs.estados.map((est: any) => (
                                                        <SelectItem key={est.id} value={est.id.toString()}>{est.nombre}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <span className="text-sm font-medium">Desde</span>
                                                <Input
                                                    type="date"
                                                    value={filters.fecha_desde}
                                                    onChange={(e) => handleFilterChange("fecha_desde", e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <span className="text-sm font-medium">Hasta</span>
                                                <Input
                                                    type="date"
                                                    value={filters.fecha_hasta}
                                                    onChange={(e) => handleFilterChange("fecha_hasta", e.target.value)}
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <span className="text-sm font-medium">Relator</span>
                                                <Select
                                                    value={filters.relator_id}
                                                    onValueChange={(val) => handleFilterChange("relator_id", val)}
                                                >
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Relator" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="todos">Todos</SelectItem>
                                                        <SelectItem value="con_relator" className="font-semibold text-primary">Con Relator Asignado</SelectItem>
                                                        <SelectItem value="sin_relator" className="font-semibold text-destructive">Sin Relator Asignado</SelectItem>
                                                        {catalogs.relatores.map((r: any) => (
                                                            <SelectItem key={r.id} value={r.id.toString()}>{r.apellido}, {r.nombre}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-2">
                                                <span className="text-sm font-medium">Instructor</span>
                                                <Select
                                                    value={filters.instructor_id}
                                                    onValueChange={(val) => handleFilterChange("instructor_id", val)}
                                                >
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Instructor" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="todos">Todos</SelectItem>
                                                        {catalogs.instructores.map((i: any) => (
                                                            <SelectItem key={i.id} value={i.id.toString()}>{i.apellido}, {i.nombre}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <span className="text-sm font-medium">Estado de Proyecto</span>
                                            <Select
                                                value={filters.con_proyecto}
                                                onValueChange={(val) => handleFilterChange("con_proyecto", val)}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Filtrar por proyecto" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="todos">Todos</SelectItem>
                                                    <SelectItem value="true" className="text-emerald-600 font-semibold">Con Proyecto</SelectItem>
                                                    <SelectItem value="false" className="text-muted-foreground">Sin Proyecto</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    <div className="space-y-4 pt-4 border-t">
                                        <div className="flex items-center space-x-2">
                                            <Checkbox
                                                id="es_unipersonal"
                                                checked={filters.es_unipersonal}
                                                onCheckedChange={(checked) => handleFilterChange("es_unipersonal", checked === true)}
                                            />
                                            <label
                                                htmlFor="es_unipersonal"
                                                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                            >
                                                Es Trámite Unipersonal
                                            </label>
                                        </div>

                                        {filters.es_unipersonal && (
                                            <div className="space-y-2 animate-in slide-in-from-top-2 fade-in">
                                                <span className="text-sm font-medium">Juez Unipersonal Asignado</span>
                                                <Select
                                                    value={filters.juez_unipersonal_id}
                                                    onValueChange={(val) => handleFilterChange("juez_unipersonal_id", val)}
                                                >
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Seleccione Juez" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="todos">Todos</SelectItem>
                                                        {catalogs.jueces.map((j: any) => (
                                                            <SelectItem key={j.id} value={j.id.toString()}>{j.apellido}, {j.nombre}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                    </div>


                                    <DialogFooter>
                                        <Button variant="outline" onClick={clearFilters}>Limpiar</Button>
                                        <Button onClick={applyFilters}>Aplicar Filtros</Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>

                            <Button variant="outline" size="icon" title="Exportar a PDF" onClick={async () => {
                                toast.info("Generando PDF...", { duration: 2000 });
                                try {
                                    const params = {
                                        page: 1,
                                        limit: 1000,
                                        search: activeFilters.search,
                                        estado_actual_id: activeFilters.estado_actual_id !== "todos" ? activeFilters.estado_actual_id : undefined,
                                        instructor_id: activeFilters.instructor_id !== "todos" ? activeFilters.instructor_id : undefined,
                                        relator_id: activeFilters.relator_id === "con_relator" ? "con_relator" :
                                            activeFilters.relator_id === "sin_relator" ? "sin_relator" :
                                                activeFilters.relator_id !== "todos" ? activeFilters.relator_id : undefined,
                                        fecha_desde: activeFilters.fecha_desde || undefined,
                                        fecha_hasta: activeFilters.fecha_hasta || undefined,
                                        orderBy: sortConfig.map(s => `${s.field}:${s.direction}`).join(',')
                                    };

                                    const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/expedientes`, { params });
                                    const dataToPrint = response.data.expedientes || (Array.isArray(response.data) ? response.data : []);

                                    const { jsPDF } = await import("jspdf");
                                    const autoTable = (await import("jspdf-autotable")).default;

                                    const doc = new jsPDF({ orientation: "landscape" });

                                    doc.setFontSize(18);
                                    doc.text("Listado de Expedientes", 14, 20);
                                    doc.setFontSize(10);
                                    doc.text(`Generado el: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 14, 26);

                                    let filterText = "Filtros: Ninguno";
                                    const activeFilterParts = [];
                                    if (activeFilters.search) activeFilterParts.push(`Búsqueda: "${activeFilters.search}"`);
                                    if (activeFilters.estado_actual_id !== 'todos') activeFilterParts.push(`Estado: ${catalogs.estados.find((e: any) => e.id.toString() === activeFilters.estado_actual_id)?.nombre}`);
                                    if (activeFilters.fecha_desde) activeFilterParts.push(`Desde: ${activeFilters.fecha_desde}`);

                                    if (activeFilterParts.length > 0) {
                                        filterText = "Filtros: " + activeFilterParts.join(", ");
                                        doc.text(filterText, 14, 32);
                                    }

                                    autoTable(doc, {
                                        startY: 35,
                                        head: [['Número', 'Carátula', 'Relator', 'Estado', 'Fecha Estado', 'Observaciones']],
                                        body: dataToPrint.map((item: any) => [
                                            `${item.numero}/${item.anio}${item.incidente ? '/' + item.incidente : ''}`,
                                            item.caratula,
                                            item.Relator?.iniciales || '-',
                                            item.EstadoActual?.nombre || 'Ingresado',
                                            item.fecha_estado ? format(new Date(item.fecha_estado), "dd/MM/yyyy") : '-',
                                            (item.EstadoActual?.nombre && item.EstadoActual.nombre.toLowerCase().includes('autos a resolver') && item.con_proyecto) ? 'Con Proyecto' : ''
                                        ]),
                                        columnStyles: {
                                            0: { cellWidth: 35, valign: 'middle' },
                                            1: { cellWidth: 'auto', valign: 'middle' },
                                            2: { cellWidth: 20, halign: 'center', valign: 'middle' }, // Relator - Centered & Compact
                                            3: { cellWidth: 25, halign: 'center', valign: 'middle' }, // Estado - Centered & Compact
                                            4: { cellWidth: 25, halign: 'center', valign: 'middle' }, // Fecha - Centered & Compact
                                            5: { cellWidth: 50, valign: 'middle' }
                                        },
                                        styles: { fontSize: 9, cellPadding: 2, overflow: 'linebreak', valign: 'middle' },
                                        headStyles: { fillColor: [41, 128, 185], textColor: 255, fontStyle: 'bold', halign: 'center', valign: 'middle' }
                                    });

                                    doc.save("expedientes_listado.pdf");
                                    toast.success("PDF Generado exitosamente");

                                } catch (error) {
                                    console.error("Error generating PDF", error);
                                    toast.error("Error al generar el PDF");
                                }
                            }}>
                                <Printer size={16} />
                            </Button>
                        </div>

                        {/* Active Filters Badges */}
                        {hasActiveFilters() && (
                            <div className="flex flex-wrap gap-2 animate-in fade-in slide-in-from-top-1">
                                {Object.entries(activeFilters).map(([key, value]) => {
                                    if (key === 'search' || value === 'todos' || value === '') return null;
                                    return (
                                        <div key={key} className="flex items-center gap-1 rounded-full border bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted/80">
                                            {getFilterLabel(key, value)}
                                            <button
                                                onClick={() => removeFilter(key)}
                                                className="ml-1 rounded-full outline-none ring-offset-background focus:ring-2 focus:ring-ring focus:ring-offset-2"
                                            >
                                                <X className="h-3 w-3 text-muted-foreground hover:text-foreground" />
                                                <span className="sr-only">Remove</span>
                                            </button>
                                        </div>
                                    );
                                })}
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                                    onClick={clearFilters}
                                >
                                    Limpiar todos
                                </Button>
                            </div>
                        )}
                    </div>

                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[40px]">
                                        {(user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN' || user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN') && (
                                            <Checkbox
                                                checked={expedientes.some(e => e.can_receive) && expedientes.filter(e => e.can_receive).every(e => selectedIds.includes(e.id))}
                                                onCheckedChange={toggleSelectAll}
                                                disabled={!expedientes.some(e => e.can_receive)}
                                            />
                                        )}
                                    </TableHead>
                                    <TableHead className="w-[100px]">Número</TableHead>
                                    <TableHead className="max-w-[400px]">Carátula</TableHead>
                                    <TableHead className="text-center">Ingreso</TableHead>
                                    <TableHead className="text-left pl-4">Estado</TableHead>
                                    <TableHead className="text-center">Fecha Estado</TableHead>
                                    <TableHead className="text-center">Relator</TableHead>
                                    <TableHead className="text-center">Instructor</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={9} className="h-24 text-center">
                                            Cargando expedientes...
                                        </TableCell>
                                    </TableRow>
                                ) : expedientes.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={9} className="h-24 text-center">
                                            No se encontraron expedientes.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    expedientes.map((exp) => (
                                        <TableRow
                                            key={exp.id}
                                            className="cursor-pointer hover:bg-muted/50"
                                            onClick={(e) => {
                                                // Prevent navigation if clicking checkbox cell area
                                                // But actually, Checkbox handles its own click.
                                                // If we click the ROW, we normally navigate.
                                                // Let's ensure navigation doesn't happen if we select text or click specific elements.
                                                router.push(`/dashboard/expedientes/${exp.id}`)
                                            }}
                                        >
                                            <TableCell onClick={(e) => e.stopPropagation()}>
                                                {(user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN' || user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN') && (
                                                    <Checkbox
                                                        checked={selectedIds.includes(exp.id)}
                                                        onCheckedChange={() => toggleSelect(exp.id)}
                                                        disabled={!exp.can_receive}
                                                    />
                                                )}
                                            </TableCell>
                                            <TableCell className="font-medium whitespace-nowrap">
                                                {exp.numero}/{exp.anio}{exp.incidente ? `/${exp.incidente}` : ""}
                                            </TableCell>
                                            <TableCell className="max-w-[400px] break-words whitespace-normal font-medium">
                                                {exp.caratula}
                                                {exp.es_unipersonal && (
                                                    <span title="Trámite Unipersonal" className="ml-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-purple-100 text-xs font-bold text-purple-700 ring-1 ring-inset ring-purple-700/10">
                                                        U
                                                    </span>
                                                )}
                                                {exp.inhibiciones_count > 0 && (
                                                    <span title="Tiene Inhibiciones activas" className="ml-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-red-100 text-xs font-bold text-red-700 ring-1 ring-inset ring-red-700/10">
                                                        I
                                                    </span>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-center whitespace-nowrap">
                                                {format(new Date(exp.fecha_ingreso), "dd/MM/yyyy")}
                                            </TableCell>
                                            <TableCell className="text-left pl-4">
                                                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ${statusColor(exp.EstadoActual?.nombre || "Ingresado")}`}>
                                                    {exp.EstadoActual?.nombre || "Ingresado"}
                                                </span>
                                                {exp.con_proyecto && (
                                                    <span title="Con Proyecto" className="ml-1 inline-flex h-5 w-auto px-1.5 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700 ring-1 ring-inset ring-indigo-700/10">
                                                        CP
                                                    </span>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-center whitespace-nowrap">
                                                {exp.fecha_estado ? format(new Date(exp.fecha_estado), "dd/MM/yyyy") : "-"}
                                            </TableCell>
                                            <TableCell className="text-center text-sm">
                                                {exp.Relator?.iniciales || "-"}
                                            </TableCell>
                                            <TableCell className="text-center text-sm">
                                                {exp.Instructor?.iniciales || "-"}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <ExpedienteActions
                                                    expedienteId={exp.id}
                                                    currentStatus={exp.EstadoActual?.nombre || "Ingresado"}
                                                    onUpdate={fetchExpedientes}
                                                />
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    {/* Pagination Footer */}
                    <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">Filas por página:</span>
                            <Select
                                value={pagination.limit.toString()}
                                onValueChange={(val) => setPagination(prev => ({ ...prev, limit: parseInt(val), page: 1 }))}
                            >
                                <SelectTrigger className="w-[80px]">
                                    <SelectValue placeholder="25" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="10">10</SelectItem>
                                    <SelectItem value="15">15</SelectItem>
                                    <SelectItem value="20">20</SelectItem>
                                    <SelectItem value="25">25</SelectItem>
                                    <SelectItem value="50">50</SelectItem>
                                    <SelectItem value="100">100</SelectItem>
                                </SelectContent>
                            </Select>
                            <span className="text-sm text-muted-foreground ml-2">
                                Total: {pagination.totalItems} registros
                            </span>
                        </div>

                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setPagination(prev => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                                disabled={pagination.page <= 1}
                            >
                                Anterior
                            </Button>
                            <span className="text-sm px-2">
                                Página {pagination.page} de {pagination.totalPages || 1}
                            </span>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setPagination(prev => ({ ...prev, page: Math.min(pagination.totalPages, prev.page + 1) }))}
                                disabled={pagination.page >= pagination.totalPages}
                            >
                                Siguiente
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div >
    );
}
