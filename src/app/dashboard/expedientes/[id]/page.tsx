"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import axios from "axios";
import { format } from "date-fns";
import { Loader2, ArrowLeft, History, FileText, User, Repeat, Eye, Printer, ArrowDownToLine, ShieldAlert, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ExpedienteForm } from "@/components/expedientes/ExpedienteForm";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { generateExpedientePDF } from "@/utils/pdfGenerator";
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/context/AuthContext";

export default function ExpedienteDetailsPage() {
    const { id } = useParams();
    const router = useRouter();
    const { user } = useAuth();
    const [expediente, setExpediente] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);

    const fetchExpediente = async () => {
        // Don't set loading true on every refresh to avoid flicker if just updating badge, 
        // or accept it. For now let's keep it simple or remove setIsLoading(true) if unwanted.
        // But original code had it.
        // If we call it from addInhibicion, we might not want full shield loader.
        // Let's keep strict move for now.
        setIsLoading(true);
        try {
            const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/expedientes/${id}`);
            setExpediente(response.data);
        } catch (error) {
            console.error("Error fetching expediente", error);
            toast.error("Error al cargar el expediente");
            // MOCK fallback
            if (id === "1") {
                setExpediente({
                    id: 1,
                    numero: "123",
                    anio: "2026",
                    incidente: "",
                    caratula: "PEREZ, JUAN S/ ROBO",
                    juzgado_id: "1",
                    delito_id: "1",
                    fecha_ingreso: "2026-01-15",
                    estado: "Ingresado",
                    movimientos: [
                        { id: 1, fecha: "2026-01-15", estado: "Ingresado", usuario: "mesa.entradas", detalle: "Ingreso al sistema" }
                    ]
                });
            }
        } finally {
            setIsLoading(false);
        }
    };

    // Circulation History State
    const [circulacionHistory, setCirculacionHistory] = useState<any[]>([]);
    const [selectedCirculacion, setSelectedCirculacion] = useState<any>(null); // For modal
    const [isInternalModalOpen, setIsInternalModalOpen] = useState(false);

    // --- Inhibiciones State & Logic ---
    const [inhibiciones, setInhibiciones] = useState<any[]>([]);
    const [jueces, setJueces] = useState<any[]>([]);
    const [isInhibicionModalOpen, setIsInhibicionModalOpen] = useState(false);
    const [newInhibicion, setNewInhibicion] = useState({ juez_id: "", motivo: "" });

    const fetchInhibiciones = async () => {
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/inhibiciones?expediente_id=${id}`);
            setInhibiciones(res.data);
        } catch (error) {
            console.error("Error fetching inhibiciones", error);
        }
    };

    const fetchJueces = async () => {
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/jueces`);
            setJueces(res.data);
        } catch (error) {
            console.error("Error fetching jueces", error);
        }
    };

    const handleAddInhibicion = async () => {
        if (!newInhibicion.juez_id || !newInhibicion.motivo) {
            toast.error("Complete todos los campos");
            return;
        }
        try {
            await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/inhibiciones`, {
                expediente_id: id,
                juez_id: newInhibicion.juez_id,
                motivo: newInhibicion.motivo
            });
            toast.success("Inhibición agregada");
            setIsInhibicionModalOpen(false);
            setNewInhibicion({ juez_id: "", motivo: "" });
            fetchInhibiciones();
            fetchExpediente();
        } catch (error: any) {
            toast.error(error.response?.data?.error || "Error al agregar inhibición");
        }
    };

    const handleRemoveInhibicion = async (inhibicionId: string) => {
        if (!confirm("¿Está seguro de eliminar esta inhibición?")) return;
        try {
            await axios.delete(`${process.env.NEXT_PUBLIC_API_URL}/inhibiciones/${inhibicionId}`);
            toast.success("Inhibición eliminada");
            fetchInhibiciones();
            fetchExpediente();
        } catch (error) {
            toast.error("Error al eliminar inhibición");
        }
    };

    useEffect(() => {
        if (id) {
            fetchInhibiciones();
            fetchJueces();
        }
    }, [id]);

    // Group movements logic
    const movements = expediente?.Movimientos || expediente?.movimientos || [];

    // Sort descending by date (newest first)
    const sortedMovements = [...movements].sort((a: any, b: any) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

    const movementsByType = {
        estados: sortedMovements.filter((m: any) =>
            !m.detalle?.startsWith("Asignación de Juez") &&
            !m.detalle?.startsWith("Asignación de Relator") &&
            !m.detalle?.includes("Reingreso a Secretaría Penal") // Exclude Reingresos from State Changes
        ),
        jueces: sortedMovements.filter((m: any) => m.detalle?.startsWith("Asignación de Juez")),
        relatores: sortedMovements.filter((m: any) => m.detalle?.startsWith("Asignación de Relator")),
    };

    useEffect(() => {
        fetchExpediente();
    }, [id]);



    const fetchCirculacionHistory = async () => {
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/circulacion/historial/${id}`);
            // Force sort descending
            const sorted = res.data.sort((a: any, b: any) =>
                new Date(b.fecha_ingreso).getTime() - new Date(a.fecha_ingreso).getTime()
            );
            setCirculacionHistory(sorted);
        } catch (error) {
            console.error(error);
            toast.error("Error al cargar historial de circulación");
        }
    };

    useEffect(() => {
        if (id) fetchCirculacionHistory();
    }, [id]);

    if (isLoading) {
        return <div className="flex h-[50vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
    }

    if (!expediente) {
        return (
            <div className="flex flex-col items-center justify-center h-[50vh] gap-4">
                <h2 className="text-xl font-semibold">Expediente no encontrado</h2>
                <Button onClick={() => router.back()}>Volver</Button>
            </div>
        )
    }





    const handleReingreso = async () => {
        try {
            toast.info("Registrando reingreso...");
            await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/circulacion/reingreso`, {
                expediente_id: expediente.id,
                observacion: "Reingreso por sistema"
            });
            toast.success("Expediente recepcionado correctamente");
            fetchExpediente(); // Refresh data
        } catch (error) {
            console.error(error);
            toast.error("Error al registrar reingreso");
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500 max-w-5xl mx-auto">
            <Tabs defaultValue="detalles" className="space-y-4">
                <div className="flex items-center justify-between gap-4 mb-4">
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="icon" onClick={() => router.back()}>
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                        <div>
                            <div className="flex items-center gap-3">
                                <h2 className="text-xl font-bold tracking-tight">Expediente {expediente.numero}/{expediente.anio}{expediente.incidente ? `/${expediente.incidente}` : ""}</h2>
                                {(expediente.Juez || expediente.JuezUnipersonal) ? (
                                    <Badge variant="default" className="bg-blue-600">Sorteado</Badge>
                                ) : (
                                    <Badge variant="secondary">Pendiente Sorteo</Badge>
                                )}
                                <Button
                                    size="sm"
                                    variant={expediente.con_proyecto ? "default" : "outline"}
                                    className={`h-6 text-xs ${expediente.con_proyecto ? 'bg-indigo-600 hover:bg-indigo-700' : 'text-muted-foreground'}`}
                                    onClick={async () => {
                                        try {
                                            const newStatus = !expediente.con_proyecto;
                                            toast.info(`Cambiando a ${newStatus ? "Con Proyecto" : "Sin Proyecto"}...`);
                                            await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/expedientes/${expediente.id}`, {
                                                con_proyecto: newStatus
                                            }, {
                                                headers: { Authorization: `Bearer ${localStorage.getItem("expedientes_penal_token")}` }
                                            });
                                            toast.success("Estado de proyecto actualizado");
                                            fetchExpediente();
                                        } catch (e) {
                                            console.error(e);
                                            toast.error("Error al actualizar estado");
                                        }
                                    }}
                                >
                                    {expediente.con_proyecto ? "Con Proyecto" : "Sin Proyecto"}
                                </Button>
                            </div>
                            <p className="text-lg font-bold text-foreground mt-1">{expediente.caratula}</p>
                        </div>
                    </div>



                    <div className="flex items-center gap-4">

                        <TabsList>
                            <TabsTrigger value="detalles">
                                <FileText className="mr-2 h-4 w-4" />
                                Detalles
                            </TabsTrigger>
                            <TabsTrigger value="movimientos">
                                <History className="mr-2 h-4 w-4" />
                                Movimientos
                            </TabsTrigger>
                            <TabsTrigger value="circulacion">
                                <Repeat className="mr-2 h-4 w-4" />
                                Circulación
                            </TabsTrigger>
                            <TabsTrigger value="inhibiciones">
                                <ShieldAlert className="mr-2 h-4 w-4" />
                                Inhibiciones
                                {inhibiciones.length > 0 && <Badge variant="destructive" className="ml-2 h-5 w-5 p-0 flex justify-center items-center rounded-full text-[10px]">{inhibiciones.length}</Badge>}
                            </TabsTrigger>
                        </TabsList>
                    </div>
                </div>

                <TabsContent value="inhibiciones" className="animate-in slide-in-from-right-5 duration-300">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between">
                            <div>
                                <CardTitle>Inhibiciones y Recusaciones</CardTitle>
                                <CardDescription>Gestión de jueces inhibidos para este expediente.</CardDescription>
                            </div>
                            <Button onClick={() => setIsInhibicionModalOpen(true)} size="sm">
                                <Plus className="mr-2 h-4 w-4" />
                                Nueva Inhibición
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Juez Inhibido</TableHead>
                                        <TableHead>Motivo</TableHead>
                                        <TableHead>Fecha</TableHead>
                                        <TableHead>Registrado Por</TableHead>
                                        <TableHead className="text-right">Acciones</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {inhibiciones.map((inh) => (
                                        <TableRow key={inh.id}>
                                            <TableCell className="font-medium">
                                                {inh.Juez ? `${inh.Juez.apellido}, ${inh.Juez.nombre}` : '-'}
                                            </TableCell>
                                            <TableCell>{inh.motivo}</TableCell>
                                            <TableCell>{format(new Date(inh.fecha_inhibicion), "dd/MM/yyyy")}</TableCell>
                                            <TableCell>{inh.Usuario ? `${inh.Usuario.nombre}` : '-'}</TableCell>
                                            <TableCell className="text-right">
                                                <Button variant="ghost" size="sm" className="text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => handleRemoveInhibicion(inh.id)}>
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                    {inhibiciones.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                                                No hay inhibiciones registradas.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="detalles" className="animate-in slide-in-from-left-5 duration-300">
                    <ExpedienteForm
                        initialData={expediente}
                        extraFooterContent={
                            <>
                                {(() => {
                                    const canReceiveRole = (user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN');
                                    if (!canReceiveRole) return null;

                                    let canReceiveState = false;
                                    if (circulacionHistory && circulacionHistory.length > 0) {
                                        const lastItem = circulacionHistory[0];
                                        if (lastItem.type !== 'REINGRESO') {
                                            const lastCirc = lastItem.data || lastItem;
                                            if (lastCirc.fecha_egreso) {
                                                canReceiveState = true;
                                            }
                                        }
                                    }

                                    return (
                                        <Button
                                            variant="default"
                                            className={`bg-emerald-600 hover:bg-emerald-700 w-auto ${!canReceiveState ? 'opacity-50 cursor-not-allowed' : ''}`}
                                            disabled={!canReceiveState}
                                            onClick={handleReingreso}
                                        >
                                            <ArrowDownToLine className="mr-2 h-4 w-4" />
                                            Recibir
                                        </Button>
                                    );
                                })()}

                                <Button variant="outline" type="button" onClick={async (e) => {
                                    e.preventDefault();
                                    toast.info("Generando PDF...");
                                    try {
                                        generateExpedientePDF(expediente, movementsByType, circulacionHistory, inhibiciones);
                                        toast.success("PDF descargado correctamente");
                                    } catch (e) { console.error(e); toast.error("Error al generar PDF"); }
                                }}>
                                    <Printer className="mr-2 h-4 w-4" />
                                    Imprimir PDF
                                </Button>

                            </>
                        }
                    />
                </TabsContent>

                <TabsContent value="movimientos" className="animate-in slide-in-from-right-5 duration-300">
                    <Card>
                        <CardHeader>
                            <CardTitle>Historial de Movimientos</CardTitle>
                            <CardDescription>Registro de todos los cambios de estado y pases.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Accordion type="single" collapsible className="w-full space-y-4">
                                <AccordionItem value="estados" className="border rounded-md px-2">
                                    <AccordionTrigger className="hover:no-underline hover:bg-muted/50 px-2 rounded-sm py-3 font-semibold text-base">
                                        Historial de Cambios de Estados
                                    </AccordionTrigger>
                                    <AccordionContent className="px-2 pb-4">
                                        <div className="space-y-1 pt-2">
                                            {movementsByType.estados.length > 0 ? movementsByType.estados.map((mov: any, index: number) => (
                                                <div key={mov.id} className={`rounded-lg p-3 ${index % 2 === 0 ? 'bg-transparent' : 'bg-muted/40'}`}>
                                                    <div className="flex justify-between items-start mb-1">
                                                        <div className="flex gap-2 items-center">
                                                            <span className="font-semibold text-primary">Estado:</span>
                                                            <span className="font-medium text-foreground">{mov.EstadoNuevo?.nombre || mov.estado}</span>
                                                        </div>
                                                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                                                            {format(new Date(mov.fecha), "dd/MM/yyyy HH:mm")}
                                                        </span>
                                                    </div>
                                                    <div className="text-sm pl-2 border-l-2 border-primary/20 mt-1">
                                                        <span className="font-semibold text-xs text-muted-foreground uppercase block mb-0.5">Motivo / Detalle</span>
                                                        <p className="text-foreground text-sm">{mov.detalle || "Sin detalle"}</p>
                                                    </div>
                                                </div>
                                            )) : <p className="text-muted-foreground text-sm italic">Sin cambios de estado registrados.</p>}
                                        </div>
                                    </AccordionContent>
                                </AccordionItem>

                                <AccordionItem value="jueces" className="border rounded-md px-2">
                                    <AccordionTrigger className="hover:no-underline hover:bg-muted/50 px-2 rounded-sm py-3 font-semibold text-base">
                                        Historial de Asignaciones de Jueces
                                    </AccordionTrigger>
                                    <AccordionContent className="px-2 pb-4">
                                        <div className="space-y-1 pt-2">
                                            {movementsByType.jueces.length > 0 ? movementsByType.jueces.map((mov: any, index: number) => (
                                                <div key={mov.id} className={`rounded-lg p-3 ${index % 2 === 0 ? 'bg-transparent' : 'bg-muted/40'}`}>
                                                    <div className="flex justify-between items-start mb-1">
                                                        <span className="font-medium text-foreground">{mov.detalle}</span>
                                                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                                                            {format(new Date(mov.fecha), "dd/MM/yyyy HH:mm")}
                                                        </span>
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Por: {mov.Usuario?.username || "Sistema"}
                                                    </div>
                                                </div>
                                            )) : <p className="text-muted-foreground text-sm italic">Sin jueces historicos asignados.</p>}
                                        </div>
                                    </AccordionContent>
                                </AccordionItem>

                                <AccordionItem value="relatores" className="border rounded-md px-2">
                                    <AccordionTrigger className="hover:no-underline hover:bg-muted/50 px-2 rounded-sm py-3 font-semibold text-base">
                                        Historial de Asignaciones de Relatores
                                    </AccordionTrigger>
                                    <AccordionContent className="px-2 pb-4">
                                        <div className="space-y-1 pt-2">
                                            {movementsByType.relatores.length > 0 ? movementsByType.relatores.map((mov: any, index: number) => (
                                                <div key={mov.id} className={`rounded-lg p-3 ${index % 2 === 0 ? 'bg-transparent' : 'bg-muted/40'}`}>
                                                    <div className="flex justify-between items-start mb-1">
                                                        <span className="font-medium text-foreground">{mov.detalle}</span>
                                                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                                                            {format(new Date(mov.fecha), "dd/MM/yyyy HH:mm")}
                                                        </span>
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Por: {mov.Usuario?.username || "Sistema"}
                                                    </div>
                                                </div>
                                            )) : <p className="text-muted-foreground text-sm italic">Sin relatores historicos asignados.</p>}
                                        </div>
                                    </AccordionContent>
                                </AccordionItem>
                            </Accordion>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="circulacion" className="animate-in slide-in-from-right-5 duration-300">
                    <Card>
                        <CardHeader>
                            <CardTitle>Historial de Circulación</CardTitle>
                            <CardDescription>Seguimiento de pases entre vocalías.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Destino</TableHead>
                                        <TableHead>Ingreso</TableHead>
                                        <TableHead>Egreso</TableHead>
                                        <TableHead className="text-right">Acciones</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {circulacionHistory.map((item: any) => {
                                        // Safe date formatter
                                        const safeDate = (d: any) => {
                                            if (!d) return "-";
                                            try {
                                                const date = new Date(d);
                                                return isNaN(date.getTime()) ? "-" : format(date, "dd/MM/yyyy HH:mm");
                                            } catch { return "-"; }
                                        };

                                        // HANDLE REINGRESO TYPE
                                        if (item.type === 'REINGRESO') {
                                            return (
                                                <TableRow key={`reingreso-${item.data.id}`}>
                                                    <TableCell>
                                                        <Badge variant="secondary" className="bg-gray-200 text-gray-800 border-gray-400">Secretaría Penal</Badge>
                                                    </TableCell>
                                                    <TableCell>{safeDate(item.fecha)}</TableCell>
                                                    <TableCell>-</TableCell>
                                                    <TableCell className="text-right">
                                                        <span className="text-xs text-muted-foreground">{item.data.detalle}</span>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        }

                                        // HANDLE CIRCULATION TYPE
                                        const circ = item.data || item; // Support legacy or new structure
                                        const vocaliaName = circ.Vocalia?.apellido ? `${circ.Vocalia.apellido}, ${circ.Vocalia.nombre}` : (circ.Vocalia?.nombre || "Mesa de Entradas");

                                        return (
                                            <TableRow key={circ.id}>
                                                <TableCell>
                                                    <Badge variant="outline">{vocaliaName}</Badge>
                                                </TableCell>
                                                <TableCell>{safeDate(circ.fecha_ingreso)}</TableCell>
                                                <TableCell>
                                                    {circ.fecha_egreso ? safeDate(circ.fecha_egreso) : <Badge className="bg-green-100 text-green-800 hover:bg-green-100">En Posesión</Badge>}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button variant="ghost" size="sm" onClick={() => {
                                                        setSelectedCirculacion(circ);
                                                        setIsInternalModalOpen(true);
                                                    }}>
                                                        <Eye className="h-4 w-4 text-muted-foreground" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        )
                                    })}
                                    {circulacionHistory.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                                                No hay registros de circulación.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            <Dialog open={isInternalModalOpen} onOpenChange={setIsInternalModalOpen}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Movimientos Internos</DialogTitle>
                        <DialogDescription>
                            Detalle de movimientos dentro de la vocalia de {selectedCirculacion?.Vocalia?.apellido ? `${selectedCirculacion.Vocalia.apellido}, ${selectedCirculacion.Vocalia.nombre}` : selectedCirculacion?.Vocalia?.nombre}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4">
                        <div className="border rounded-md p-4 bg-muted/20">
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                    <span className="font-semibold block text-xs uppercase text-muted-foreground">Ingreso</span>
                                    <span>{selectedCirculacion?.fecha_ingreso ? format(new Date(selectedCirculacion.fecha_ingreso), "dd/MM/yyyy HH:mm") : '-'}</span>
                                </div>
                                <div>
                                    <span className="font-semibold block text-xs uppercase text-muted-foreground">Egreso</span>
                                    <span>{selectedCirculacion?.fecha_egreso ? format(new Date(selectedCirculacion.fecha_egreso), "dd/MM/yyyy HH:mm") : 'En curso'}</span>
                                </div>
                                <div className="col-span-2">
                                    <span className="font-semibold block text-xs uppercase text-muted-foreground">Observaciones de Ingreso</span>
                                    <p className="mt-1 text-foreground">{selectedCirculacion?.observaciones || "Sin observaciones"}</p>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <h4 className="text-sm font-semibold">Bitácora de Movimientos</h4>
                            {selectedCirculacion?.MovimientosInternos && selectedCirculacion.MovimientosInternos.length > 0 ? (
                                <div className="border rounded-md divide-y">
                                    {selectedCirculacion.MovimientosInternos.map((mov: any) => (
                                        <div key={mov.id} className="p-3 text-sm flex justify-between items-center">
                                            <span>{mov.detalle}</span>
                                            <div className="flex items-center gap-2 text-muted-foreground text-xs">
                                                <User className="h-3 w-3" />
                                                <span>{mov.Usuario?.username}</span>
                                                <span className="mx-1">•</span>
                                                <span>{format(new Date(mov.fecha), "dd/MM/yyyy HH:mm")}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-6 text-muted-foreground text-sm border rounded-md border-dashed">
                                    No se registraron movimientos internos durante esta etapa.
                                </div>
                            )}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={isInhibicionModalOpen} onOpenChange={setIsInhibicionModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Nueva Inhibición</DialogTitle>
                        <DialogDescription>
                            Seleccione el juez y el motivo de la inhibición.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Juez</label>
                            <select
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                value={newInhibicion.juez_id}
                                onChange={(e) => setNewInhibicion({ ...newInhibicion, juez_id: e.target.value })}
                            >
                                <option value="">Seleccione un juez</option>
                                {jueces.map((j) => (
                                    <option key={j.id} value={j.id}>
                                        {j.apellido}, {j.nombre}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Motivo</label>
                            <textarea
                                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                placeholder="Describa el motivo de la inhibición..."
                                value={newInhibicion.motivo}
                                onChange={(e) => setNewInhibicion({ ...newInhibicion, motivo: e.target.value })}
                            />
                        </div>
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={() => setIsInhibicionModalOpen(false)}>Cancelar</Button>
                        <Button onClick={handleAddInhibicion}>Guardar</Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
