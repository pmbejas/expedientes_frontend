"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, UserCheck, Shuffle } from "lucide-react";

interface AsignacionesManagerProps {
    expedienteId: number;
    initialJuezId?: number | null;
    initialRelatorId?: number | null;
    onUpdate?: () => void;
}

export function AsignacionesManager({ expedienteId, initialJuezId, initialRelatorId, onUpdate }: AsignacionesManagerProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [jueces, setJueces] = useState<any[]>([]);
    const [relatores, setRelatores] = useState<any[]>([]);

    const [selectedJuezId, setSelectedJuezId] = useState<string>(initialJuezId?.toString() || "");
    const [selectedRelatorId, setSelectedRelatorId] = useState<string>(initialRelatorId?.toString() || "");

    const [assignmentDate, setAssignmentDate] = useState("");
    const [assignmentReason, setAssignmentReason] = useState("");

    useEffect(() => {
        // Set default date
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        setAssignmentDate(now.toISOString().slice(0, 16));

        const fetchCatalogs = async () => {
            try {
                const [juecesRes, relatoresRes] = await Promise.all([
                    axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/jueces`),
                    axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/relatores`)
                ]);
                setJueces(juecesRes.data);
                setRelatores(relatoresRes.data);
            } catch (error) {
                console.error("Error loading officials", error);
            }
        };
        fetchCatalogs();
    }, []);

    const handleSave = async () => {
        setIsLoading(true);
        try {
            const payload: any = {};
            if (selectedJuezId) payload.juez_id = parseInt(selectedJuezId);
            if (selectedRelatorId) {
                payload.relator_id = parseInt(selectedRelatorId);
                payload.fecha_asignacion_relator = assignmentDate;
                payload.motivo_asignacion_relator = assignmentReason;
            }

            await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/expedientes/${expedienteId}`, payload);
            toast.success("Asignaciones actualizadas correctamente");
            if (onUpdate) onUpdate();
        } catch (error) {
            console.error(error);
            toast.error("Error al guardar asignaciones");
        } finally {
            setIsLoading(false);
        }
    };

    const handleSorteo = async () => {
        setIsLoading(true);
        try {
            const response = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/expedientes/${expedienteId}/sorteo`);
            const updatedExpediente = response.data;

            if (updatedExpediente.juez_id) setSelectedJuezId(updatedExpediente.juez_id.toString());
            if (updatedExpediente.relator_id) setSelectedRelatorId(updatedExpediente.relator_id.toString());

            toast.success("Sorteo realizado con éxito");
            if (onUpdate) onUpdate();
        } catch (error: any) {
            toast.error(error.response?.data?.error || "Error al realizar el sorteo");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Gestión de Asignaciones</CardTitle>
                <CardDescription>Asigne manualmente o sortee los funcionarios responsables.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-3">
                        <Label>Juez Asignado (Preopinante)</Label>
                        <Select value={selectedJuezId} onValueChange={setSelectedJuezId}>
                            <SelectTrigger>
                                <SelectValue placeholder="Seleccionar Juez" />
                            </SelectTrigger>
                            <SelectContent>
                                {jueces.map(j => (
                                    <SelectItem key={j.id} value={j.id.toString()}>{j.nombre}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {selectedJuezId && initialJuezId?.toString() !== selectedJuezId && (
                            <p className="text-xs text-yellow-600 dark:text-yellow-400">Cambio pendiente de guardar</p>
                        )}
                    </div>

                    <div className="space-y-3">
                        <Label>Relator Asignado</Label>
                        <Select value={selectedRelatorId} onValueChange={setSelectedRelatorId}>
                            <SelectTrigger>
                                <SelectValue placeholder="Seleccionar Relator" />
                            </SelectTrigger>
                            <SelectContent>
                                {relatores.map(r => (
                                    <SelectItem key={r.id} value={r.id.toString()}>{r.nombre}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        {/* Assignment Details when Relator is selected */}
                        {selectedRelatorId && (
                            <div className="mt-4 space-y-3 p-4 border rounded-md bg-muted/20">
                                <Label className="text-xs font-semibold uppercase text-muted-foreground">Detalles de Asignación</Label>
                                <div className="grid gap-2">
                                    <Label>Fecha de Asignación</Label>
                                    <Input
                                        type="datetime-local"
                                        value={assignmentDate}
                                        onChange={(e) => setAssignmentDate(e.target.value)}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label>Motivo / Observación</Label>
                                    <Input
                                        placeholder="Motivo de la asignación..."
                                        value={assignmentReason}
                                        onChange={(e) => setAssignmentReason(e.target.value)}
                                    />
                                </div>
                            </div>
                        )}

                        {selectedRelatorId && initialRelatorId?.toString() !== selectedRelatorId && (
                            <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-2">Cambio pendiente de guardar</p>
                        )}
                    </div>
                </div>
            </CardContent>
            <CardFooter className="flex justify-between border-t pt-6">
                <Button variant="outline" onClick={handleSorteo} disabled={isLoading}>
                    <Shuffle className="mr-2 h-4 w-4" />
                    Sortear Automáticamente
                </Button>
                <Button onClick={handleSave} disabled={isLoading}>
                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <UserCheck className="mr-2 h-4 w-4" />
                    Guardar Asignaciones
                </Button>
            </CardFooter>
        </Card>
    );
}
