"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { format, differenceInDays } from "date-fns";
import {
    ArrowDownToLine,
    ArrowUpFromLine,
    Search,
    FileText,
    StickyNote,
    CheckSquare,
    Square
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { History, Printer } from "lucide-react";
import { generateExpedientePDF } from "@/utils/pdfGenerator";

export default function CirculacionPage() {
    // State
    const [enVocalia, setEnVocalia] = useState<any[]>([]);
    const [historialVocalia, setHistorialVocalia] = useState<any[]>([]);
    const [historySearchTerm, setHistorySearchTerm] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    // Modal Recepcion Massiva
    const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [observacionMasiva, setObservacionMasiva] = useState("");
    const [fechaMasiva, setFechaMasiva] = useState(new Date().toISOString().split('T')[0]);
    const [isSearching, setIsSearching] = useState(false);

    // Modal State
    const [isExitModalOpen, setIsExitModalOpen] = useState(false);
    const [selectedExpedienteId, setSelectedExpedienteId] = useState<number | null>(null);
    const [fechaSalida, setFechaSalida] = useState(new Date().toISOString().split('T')[0]);

    const [isInternalModalOpen, setIsInternalModalOpen] = useState(false);
    const [internalDetalle, setInternalDetalle] = useState("");
    const [movimientosInternos, setMovimientosInternos] = useState<any[]>([]);

    const fetchMovimientosInternos = async (circulacionId: number) => {
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/circulacion/${circulacionId}/movimientos`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
            });
            setMovimientosInternos(res.data);
        } catch (error) {
            console.error("Error loading internal movements", error);
        }
    };

    useEffect(() => {
        if (isInternalModalOpen && selectedExpedienteId) {
            fetchMovimientosInternos(selectedExpedienteId);
        }
    }, [isInternalModalOpen, selectedExpedienteId]);

    useEffect(() => {
        fetchActive();
    }, []);

    // Incremental Search Effect
    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            if (isReceiveModalOpen) {
                searchAvailable();
            }
        }, 500);

        return () => clearTimeout(delayDebounceFn);
    }, [searchTerm, isReceiveModalOpen]);

    const fetchActive = async () => {
        setIsLoading(true);
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/circulacion/active`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
            });
            setEnVocalia(res.data);

            // Also fetch history
            const resHist = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/circulacion/historial-vocalia`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
            });
            setHistorialVocalia(resHist.data);

        } catch (error) {
            console.error(error);
            toast.error("Error al cargar datos");
        } finally {
            setIsLoading(false);
        }
    };

    const searchAvailable = async () => {
        setIsSearching(true);
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/circulacion/available`, {
                params: { term: searchTerm },
                headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
            });
            setSearchResults(res.data);
        } catch (error) {
            console.error(error);
        } finally {
            setIsSearching(false);
        }
    };

    const toggleSelection = (id: number) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const handleMassiveReceive = async () => {
        if (selectedIds.length === 0) return;

        try {
            await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/circulacion/ingreso-masivo`, {
                expediente_ids: selectedIds,
                observacion: observacionMasiva,
                fecha_ingreso: fechaMasiva
            }, {
                headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
            });

            toast.success(`${selectedIds.length} Expedientes recibidos correctamente`);
            setIsReceiveModalOpen(false);
            setSearchTerm("");
            setSelectedIds([]);
            setObservacionMasiva("");
            fetchActive();

        } catch (error: any) {
            toast.error(error.response?.data?.error || "Error al recibir expedientes");
        }
    };

    // --- Exit Logic ---
    const handleRegistrarSalida = async () => {
        if (!selectedExpedienteId) return;
        try {
            await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/circulacion/${selectedExpedienteId}/salida`, {
                fecha_egreso: fechaSalida
            }, {
                headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
            });

            toast.success("Salida registrada correctamente");
            setIsExitModalOpen(false);
            setSelectedExpedienteId(null);
            fetchActive();
        } catch (error: any) {
            toast.error(error.response?.data?.error || "Error al registrar salida");
        }
    };

    // --- Internal Movement Logic ---
    const handleInternalMovement = async () => {
        if (!selectedExpedienteId || !internalDetalle) return;

        try {
            await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/circulacion/${selectedExpedienteId}/movimiento`, {
                detalle: internalDetalle
            }, {
                headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
            });

            toast.success("Movimiento interno registrado");
            toast.success("Movimiento interno registrado");
            setInternalDetalle("");
            if (selectedExpedienteId) fetchMovimientosInternos(selectedExpedienteId); // Refresh list
        } catch (error: any) {
            toast.error("Error al registrar movimiento");
        }
    };

    // --- PDF Handler ---
    const handlePrintPDF = async (expId: number) => {
        const toastId = toast.loading("Generando PDF...");
        try {
            // Fetch all necessary data in parallel
            const [expRes, circRes, inhRes] = await Promise.all([
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/expedientes/${expId}`),
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/circulacion/historial/${expId}`),
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/inhibiciones?expediente_id=${expId}`)
            ]);

            const expediente = expRes.data;
            const circulacionHistory = circRes.data.sort((a: any, b: any) =>
                new Date(b.fecha_ingreso).getTime() - new Date(a.fecha_ingreso).getTime()
            );
            const inhibiciones = inhRes.data;

            // Sort Movements
            const movements = expediente.Movimientos || [];
            const sortedMovements = [...movements].sort((a: any, b: any) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

            const movementsByType = {
                estados: sortedMovements.filter((m: any) =>
                    !m.detalle?.startsWith("Asignación de Juez") &&
                    !m.detalle?.startsWith("Asignación de Relator") &&
                    !m.detalle?.includes("Reingreso a Secretaría Penal")
                ),
                jueces: sortedMovements.filter((m: any) => m.detalle?.startsWith("Asignación de Juez")),
                relatores: sortedMovements.filter((m: any) => m.detalle?.startsWith("Asignación de Relator")),
            };

            generateExpedientePDF(expediente, movementsByType, circulacionHistory, inhibiciones);
            toast.success("PDF descargado", { id: toastId });

        } catch (error) {
            console.error(error);
            toast.error("Error al generar PDF", { id: toastId });
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex flex-col gap-1">
                    <h2 className="text-3xl font-bold tracking-tight">Circulación</h2>
                    <p className="text-muted-foreground">Gestión de pases y ubicación física de expedientes.</p>
                </div>

                <Dialog open={isReceiveModalOpen} onOpenChange={setIsReceiveModalOpen}>
                    <DialogTrigger asChild>
                        <Button className="gap-2">
                            <ArrowDownToLine className="h-4 w-4" />
                            Recibir Expedientes
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-3xl h-[80vh] flex flex-col">
                        <DialogHeader>
                            <DialogTitle>Recepción de Expedientes</DialogTitle>
                            <DialogDescription>
                                Busque y seleccione los expedientes que ingresan a su Vocalía.
                                Solo aparecen expedientes que NO están en posesión de otra oficina.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="flex flex-col gap-4 flex-1 overflow-hidden p-1">
                            {/* Search Bar */}
                            <div className="relative">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    type="search"
                                    placeholder="Buscar por número, año, carátula..."
                                    className="pl-8"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>

                            {/* Results Table */}
                            <div className="border rounded-md flex-1 overflow-auto">
                                <Table>
                                    <TableHeader className="sticky top-0 bg-secondary">
                                        <TableRow>
                                            <TableHead className="w-[50px] text-center">
                                                {/* Select All could go here */}
                                            </TableHead>
                                            <TableHead>Número</TableHead>
                                            <TableHead>Carátula</TableHead>
                                            <TableHead>Estado</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {isSearching ? (
                                            <TableRow>
                                                <TableCell colSpan={4} className="h-24 text-center">Buscando...</TableCell>
                                            </TableRow>
                                        ) : searchResults.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                                    {searchTerm ? "No se encontraron expedientes disponibles." : "Ingrese un término de búsqueda."}
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            searchResults
                                                .map((exp: any) => (
                                                    <TableRow
                                                        key={exp.id}
                                                        className="cursor-pointer hover:bg-muted/50"
                                                        onClick={() => toggleSelection(exp.id)}
                                                    >
                                                        <TableCell className="text-center">
                                                            <Checkbox
                                                                checked={selectedIds.includes(exp.id)}
                                                                className="pointer-events-none"
                                                            />
                                                        </TableCell>
                                                        <TableCell className="font-medium">
                                                            {exp.numero}/{exp.anio}{exp.incidente ? `/${exp.incidente}` : ""}
                                                        </TableCell>
                                                        <TableCell>{exp.caratula}</TableCell>
                                                        <TableCell>
                                                            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                                                Disponible
                                                            </Badge>
                                                        </TableCell>
                                                    </TableRow>
                                                ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>

                            {/* Summary & Comment */}
                            <div className="space-y-2 pt-2 border-t">
                                <div className="flex justify-between items-center">
                                    <span className="text-sm font-medium">Seleccionados: {selectedIds.length}</span>
                                </div>
                                <Textarea
                                    placeholder="Observación de ingreso (opcional para todos los seleccionados)..."
                                    value={observacionMasiva}
                                    onChange={(e) => setObservacionMasiva(e.target.value)}
                                    rows={2}
                                />
                                <div className="flex gap-2 items-center text-sm">
                                    <Label>Fecha de Recepción:</Label>
                                    <Input
                                        type="date"
                                        className="w-auto"
                                        value={fechaMasiva}
                                        onChange={(e) => setFechaMasiva(e.target.value)}
                                    />
                                    <span className="text-muted-foreground text-xs">(Editable)</span>
                                </div>
                            </div>
                        </div>

                        <DialogFooter>
                            <Button variant="outline" onClick={() => setIsReceiveModalOpen(false)}>Cancelar</Button>
                            <Button onClick={handleMassiveReceive} disabled={selectedIds.length === 0}>
                                Confirmar Recepción ({selectedIds.length})
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>



            <Tabs defaultValue="active" className="w-full">
                <TabsList>
                    <TabsTrigger value="active">En Vocalía ({enVocalia.length})</TabsTrigger>
                    <TabsTrigger value="history">Historial Completo</TabsTrigger>
                </TabsList>

                <TabsContent value="active">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <FileText className="h-5 w-5" />
                                Expedientes Activos
                            </CardTitle>
                            <CardDescription>Expedientes físicos actualmente en posesión de esta oficina.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Número</TableHead>
                                        <TableHead>Carátula</TableHead>
                                        <TableHead>Ingreso</TableHead>
                                        <TableHead>Días</TableHead>
                                        <TableHead className="text-right">Acciones</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {isLoading ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="h-24 text-center">Cargando...</TableCell>
                                        </TableRow>
                                    ) : enVocalia.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="text-center h-24 text-muted-foreground">
                                                No hay expedientes activos.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        enVocalia.map(item => {
                                            const dias = differenceInDays(new Date(), new Date(item.fecha_ingreso));
                                            return (
                                                <TableRow key={item.id}>
                                                    <TableCell className="font-medium">
                                                        {item.Expediente?.numero}/{item.Expediente?.anio}{item.Expediente?.incidente ? `/${item.Expediente?.incidente}` : ""}
                                                    </TableCell>
                                                    <TableCell>{item.Expediente?.caratula}</TableCell>
                                                    <TableCell>{format(new Date(item.fecha_ingreso), "dd/MM/yyyy")}</TableCell>
                                                    <TableCell>
                                                        <Badge variant={dias > 5 ? "destructive" : "secondary"}>
                                                            {dias} días
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex justify-end gap-2">
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                title="Movimiento Interno"
                                                                onClick={() => {
                                                                    setSelectedExpedienteId(item.id);
                                                                    setIsInternalModalOpen(true);
                                                                }}
                                                            >
                                                                <StickyNote className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => {
                                                                    setSelectedExpedienteId(item.id);
                                                                    setIsExitModalOpen(true);
                                                                }}
                                                            >
                                                                <ArrowUpFromLine className="mr-2 h-3 w-3" />
                                                                Salida
                                                            </Button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            )
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="history">
                    <Card>
                        <CardHeader>
                            <div className="flex justify-between items-center">
                                <div className="flex flex-col gap-1">
                                    <CardTitle className="flex items-center gap-2">
                                        <History className="h-5 w-5" />
                                        Historial de Movimientos
                                    </CardTitle>
                                    <CardDescription>Registro de todos los ingresos y egresos de la vocalía.</CardDescription>
                                </div>
                                <div className="relative w-64">
                                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Buscar en historial..."
                                        className="pl-8 h-9"
                                        value={historySearchTerm}
                                        onChange={(e) => setHistorySearchTerm(e.target.value)}
                                    />
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Número</TableHead>
                                        <TableHead>Carátula</TableHead>
                                        <TableHead>Ingreso</TableHead>
                                        <TableHead>Egreso</TableHead>
                                        <TableHead className="text-right">Movimientos</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {isLoading ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="h-24 text-center">Cargando...</TableCell>
                                        </TableRow>
                                    ) : historialVocalia.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="text-center h-24 text-muted-foreground">
                                                Sin historial registrado.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        historialVocalia.filter(item => {
                                            if (!historySearchTerm) return true;
                                            const term = historySearchTerm.toLowerCase();
                                            let numero = `${item.Expediente?.numero}/${item.Expediente?.anio}`;
                                            if (item.Expediente?.incidente) {
                                                numero += `/${item.Expediente?.incidente}`;
                                            }
                                            const caratula = item.Expediente?.caratula?.toLowerCase() || "";
                                            return numero.includes(term) || caratula.includes(term);
                                        }).map(item => (
                                            <TableRow key={item.id}>
                                                <TableCell className="font-medium">
                                                    {item.Expediente?.numero}/{item.Expediente?.anio}{item.Expediente?.incidente ? `/${item.Expediente?.incidente}` : ""}
                                                </TableCell>
                                                <TableCell>{item.Expediente?.caratula}</TableCell>
                                                <TableCell>{item.fecha_ingreso ? format(new Date(item.fecha_ingreso), "dd/MM/yyyy") : '-'}</TableCell>
                                                <TableCell>{item.fecha_egreso ? format(new Date(item.fecha_egreso), "dd/MM/yyyy") : <Badge variant="secondary">En Vocalía</Badge>}</TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex justify-end gap-2">
                                                        {item.MovimientosInternos?.length > 0 && (
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() => {
                                                                    setSelectedExpedienteId(item.id);
                                                                    setIsInternalModalOpen(true);
                                                                }}
                                                            >
                                                                <StickyNote className="h-4 w-4 mr-2" />
                                                                Ver ({item.MovimientosInternos.length})
                                                            </Button>
                                                        )}
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            title="Imprimir Detalle"
                                                            onClick={() => handlePrintPDF(item.Expediente.id)}
                                                        >
                                                            <Printer className="h-4 w-4 text-muted-foreground" />
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* Modal Salida */}
            <Dialog open={isExitModalOpen} onOpenChange={setIsExitModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Registrar Salida</DialogTitle>
                        <DialogDescription>
                            El expediente quedará disponible para ser recibido por otra vocalía.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="py-2 space-y-2">
                        <Label>Fecha de Salida</Label>
                        <Input
                            type="date"
                            value={fechaSalida}
                            onChange={(e) => setFechaSalida(e.target.value)}
                        />
                        <p className="text-xs text-muted-foreground">
                            Debe ser posterior al ingreso.
                        </p>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsExitModalOpen(false)}>Cancelar</Button>
                        <Button onClick={handleRegistrarSalida}>Confirmar Salida</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal Movimiento Interno */}
            <Dialog open={isInternalModalOpen} onOpenChange={setIsInternalModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Nuevo Movimiento Interno</DialogTitle>
                        <DialogDescription>
                            Registre una nota o avance dentro de su vocalía.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-2 space-y-4">
                        {/* List of Previous Movements */}
                        <div className="bg-muted/30 rounded-md border p-2 h-40 overflow-y-auto space-y-2 text-sm">
                            {movimientosInternos.length === 0 ? (
                                <p className="text-center text-muted-foreground py-4">Sin movimientos internos registrados.</p>
                            ) : (
                                movimientosInternos.map((mov) => (
                                    <div key={mov.id} className="border-b pb-2 last:border-0">
                                        <div className="flex justify-between items-center text-xs text-muted-foreground">
                                            <span>{format(new Date(mov.fecha), "dd/MM/yyyy HH:mm")}</span>
                                            <span>{mov.Usuario?.nombre}</span>
                                        </div>
                                        <p className="mt-1">{mov.detalle}</p>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label>Agregar Nuevo Movimiento</Label>
                            <Textarea
                                value={internalDetalle}
                                onChange={(e) => setInternalDetalle(e.target.value)}
                                placeholder="Ej: Pase a firma, Corrección de borrador..."
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsInternalModalOpen(false)}>Cancelar</Button>
                        <Button onClick={handleInternalMovement} disabled={!internalDetalle}>Guardar</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div >
    );
}
