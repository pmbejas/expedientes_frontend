"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Loader2, FileText, Calendar, User, Eye, Download } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

export default function SorteoHistoryPage() {
    const { token } = useAuth();
    const [sorteos, setSorteos] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedSorteo, setSelectedSorteo] = useState<any>(null);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const [isLoadingDetails, setIsLoadingDetails] = useState(false);

    useEffect(() => {
        fetchHistory();
    }, []);

    const fetchHistory = async () => {
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/sorteos/historial`);
            setSorteos(res.data);
        } catch (error) {
            console.error("Error fetching history", error);
            toast.error("No se pudo cargar el historial de sorteos.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleViewDetails = async (sorteoId: number) => {
        setIsLoadingDetails(true);
        setIsDetailsOpen(true);
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/sorteos/${sorteoId}`);
            setSelectedSorteo(res.data);
        } catch (error) {
            console.error("Error fetching details", error);
            toast.error("Error al cargar detalles del sorteo.");
            setIsDetailsOpen(false);
        } finally {
            setIsLoadingDetails(false);
        }
    };

    const downloadPDF = (sorteo: any) => {
        if (!sorteo || !sorteo.Detalles) return;

        const doc = new jsPDF({ orientation: "landscape" });
        const dateStr = format(new Date(sorteo.fecha), "dd/MM/yyyy HH:mm");

        // Group by Judge logic
        const groups = sorteo.Detalles.reduce((acc: any, item: any) => {
            const judgeId = item.juez_sugerido_id;
            const key = judgeId ? judgeId.toString() : 'unassigned';
            if (!acc[key]) acc[key] = {
                id: judgeId,
                judgeName: item.JuezSugerido ? `${item.JuezSugerido.apellido}, ${item.JuezSugerido.nombre}` : "Sin Asignar",
                items: []
            };
            acc[key].items.push(item);
            return acc;
        }, {});

        let index = 0;
        const keys = Object.keys(groups);

        keys.forEach((key) => {
            const group = groups[key];

            if (index > 0) {
                doc.addPage();
            }
            index++;

            let yPos = 15;

            // Header
            doc.setFontSize(14);
            doc.text(`Reporte de Sorteo - Penal`, 14, yPos);
            doc.setFontSize(10);
            doc.text(`Fecha Sorteo: ${dateStr}`, 270, yPos, { align: 'right' });
            doc.text(`ID Sorteo: ${sorteo.id}`, 270, yPos + 5, { align: 'right' });


            yPos += 10;
            doc.setFontSize(12);
            doc.text(`Vocal: ${group.judgeName}`, 14, yPos);
            doc.text(`Cantidad: ${group.items.length}`, 270, yPos, { align: 'right' });

            // Helper for Relator Initials
            const getRelatorInitials = (item: any) => {
                if (!item.RelatorSugerido) return "-";
                const r = item.RelatorSugerido;
                const nameInit = r.nombre ? r.nombre.charAt(0) : "";
                const surInit = r.apellido ? r.apellido.charAt(0) : "";
                return `${surInit}.${nameInit}.`.toUpperCase();
            };

            // Table Data
            const tableData = group.items.map((item: any) => {
                let criterio = item.tipo_asignacion;
                if (criterio === 'Equidad') criterio = 'Automático';
                if (criterio === 'Familia') criterio = 'Asignación Previa';

                const exp = item.Expediente || {};
                const expNumero = `${exp.numero || '?'}/${exp.anio || '?'}${exp.incidente ? `/${exp.incidente}` : ''}`;
                const expCaratula = exp.caratula || '-';

                return [
                    expNumero,
                    expCaratula,
                    criterio,
                    getRelatorInitials(item)
                ];
            });

            // AutoTable
            autoTable(doc, {
                startY: yPos + 5,
                head: [['Expediente', 'Carátula', 'Criterio', 'Relator']],
                body: tableData,
                theme: 'grid',
                styles: { fontSize: 10, cellPadding: 3 },
                headStyles: { fillColor: [41, 128, 185], halign: 'center' },
                columnStyles: {
                    0: { cellWidth: 40, halign: 'center' },
                    1: { cellWidth: 'auto' },
                    2: { cellWidth: 40, halign: 'center' },
                    3: { cellWidth: 20, halign: 'center' }
                },
            });
        });

        doc.save(`sorteo_${sorteo.id}_reporte.pdf`);
    };


    return (
        <div className="p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Historial de Sorteos</h1>
                    <p className="text-muted-foreground">Revise asignaciones pasadas y reimprima reportes.</p>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Sorteos Confirmados</CardTitle>
                    <CardDescription>
                        Listado de todos los sorteos realizados en el sistema.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="flex justify-center p-8">
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        </div>
                    ) : sorteos.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                            No hay sorteos registrados aún.
                        </div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Fecha</TableHead>
                                    <TableHead>Usuario</TableHead>
                                    <TableHead>Estado</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {sorteos.map((s) => (
                                    <TableRow key={s.id}>
                                        <TableCell className="font-medium">
                                            <div className="flex flex-col">
                                                <span>{format(new Date(s.fecha), "dd MMM yyyy", { locale: es })}</span>
                                                <span className="text-xs text-muted-foreground">{format(new Date(s.fecha), "HH:mm")} hs</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                <div className="bg-primary/10 p-1.5 rounded-full">
                                                    <User className="h-3 w-3 text-primary" />
                                                </div>
                                                <span className="text-sm">
                                                    {s.Usuario ? `${s.Usuario.nombre || ''} ${s.Usuario.apellido || ''}`.trim() || s.Usuario.username : 'Sistema'}
                                                </span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                                {s.estado}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button variant="ghost" size="sm" onClick={() => handleViewDetails(s.id)}>
                                                <Eye className="h-4 w-4 mr-2" />
                                                Ver Detalles
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>

            {/* DETAILS MODAL */}
            <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
                <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
                    <DialogHeader>
                        <DialogTitle>Detalle del Sorteo #{selectedSorteo?.id}</DialogTitle>
                        <DialogDescription>
                            Realizado el {selectedSorteo && format(new Date(selectedSorteo.fecha), "PPP 'a las' p", { locale: es })}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex-1 overflow-auto border rounded-md p-2">
                        {isLoadingDetails ? (
                            <div className="flex justify-center p-8">
                                <Loader2 className="h-8 w-8 animate-spin" />
                            </div>
                        ) : selectedSorteo?.Detalles ? (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Expediente</TableHead>
                                        <TableHead>Criterio</TableHead>
                                        <TableHead>Juez Asignado</TableHead>
                                        <TableHead>Relator Asignado</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {selectedSorteo.Detalles.map((d: any) => (
                                        <TableRow key={d.id}>
                                            <TableCell>
                                                <div className="font-medium">
                                                    {d.Expediente ? `${d.Expediente.numero}/${d.Expediente.anio}${d.Expediente.incidente ? `/${d.Expediente.incidente}` : ''}` : '-'}
                                                </div>
                                                <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                                                    {d.Expediente?.caratula}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary">
                                                    {d.tipo_asignacion === 'Equidad' ? 'Automático' : (d.tipo_asignacion === 'Familia' ? 'Asignación Previa' : d.tipo_asignacion)}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                {d.JuezSugerido ? `${d.JuezSugerido.apellido}, ${d.JuezSugerido.nombre}` : '-'}
                                            </TableCell>
                                            <TableCell>
                                                {d.RelatorSugerido ? `${d.RelatorSugerido.apellido}, ${d.RelatorSugerido.nombre}` : '-'}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <p className="text-center py-4 text-muted-foreground">No hay detalles disponibles.</p>
                        )}
                    </div>

                    <div className="flex justify-end pt-4">
                        <Button onClick={() => downloadPDF(selectedSorteo)} disabled={isLoadingDetails || !selectedSorteo}>
                            <Download className="mr-2 h-4 w-4" />
                            Descargar Informe PDF
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
