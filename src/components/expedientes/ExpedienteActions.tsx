"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
    MoreHorizontal,
    Eye,
    ArrowRightLeft,
    UserPlus,
    FileClock
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import axios from "axios";

interface ExpedienteActionsProps {
    expedienteId: number;
    currentStatus: string;
    onUpdate?: () => void;
}

interface CatalogoItem {
    id: number;
    nombre: string;
    // Add other fields if needed
}

export function ExpedienteActions({ expedienteId, currentStatus, onUpdate }: ExpedienteActionsProps) {
    const router = useRouter();
    const { user } = useAuth();

    // Dialog States
    const [isStatusOpen, setIsStatusOpen] = useState(false);
    const [isAssignOpen, setIsAssignOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    // Form States
    const [newStatusId, setNewStatusId] = useState("");
    const [observation, setObservation] = useState("");
    const [movementDate, setMovementDate] = useState("");
    const [selectedOfficialId, setSelectedOfficialId] = useState("");
    const [roleToAssign, setRoleToAssign] = useState<"juez" | "relator">("juez");

    // Catalog Data
    const [estados, setEstados] = useState<CatalogoItem[]>([]);
    const [jueces, setJueces] = useState<CatalogoItem[]>([]);
    const [relatores, setRelatores] = useState<CatalogoItem[]>([]);

    useEffect(() => {
        if (isStatusOpen) {
            // Set default date to current local date-time formatted for input
            const now = new Date();
            now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
            setMovementDate(now.toISOString().slice(0, 16));

            if (estados.length === 0) {
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/estados`)
                    .then(res => setEstados(res.data))
                    .catch(err => console.error("Error loading estados", err));
            }
        }
    }, [isStatusOpen, estados.length]);

    useEffect(() => {
        if (isAssignOpen) {
            // Set default date if not already set, useful for relator assignment
            if (!movementDate) {
                const now = new Date();
                now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
                setMovementDate(now.toISOString().slice(0, 16));
            }

            if (roleToAssign === "juez" && jueces.length === 0) {
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/jueces`)
                    .then(res => setJueces(res.data))
                    .catch(err => console.error("Error loading jueces", err));
            } else if (roleToAssign === "relator" && relatores.length === 0) {
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/relatores`)
                    .then(res => setRelatores(res.data))
                    .catch(err => console.error("Error loading relatores", err));
            }
        }
    }, [isAssignOpen, roleToAssign, jueces.length, relatores.length]);


    const handleStatusChange = async () => {
        if (!newStatusId) return;
        setIsLoading(true);
        try {
            await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/expedientes/${expedienteId}/movimientos`, {
                estado_nuevo_id: parseInt(newStatusId),
                detalle: observation,
                fecha: movementDate, // Send selected date
            });
            toast.success("Estado actualizado correctamente");
            setIsStatusOpen(false);
            if (onUpdate) onUpdate();
        } catch (error: any) {
            console.error(error);
            toast.error(error.response?.data?.error || "Error al actualizar estado");
        } finally {
            setIsLoading(false);
            setObservation("");
            setNewStatusId("");
        }
    };

    const handleAssign = async () => {
        if (!selectedOfficialId) return;
        setIsLoading(true);
        try {
            const payload: any = {};
            if (roleToAssign === "juez") {
                payload.juez_id = parseInt(selectedOfficialId);
            } else {
                payload.relator_id = parseInt(selectedOfficialId);
                // Include assignment details for Relator
                if (movementDate) payload.fecha_asignacion_relator = movementDate;
                if (observation) payload.motivo_asignacion_relator = observation;
            }

            await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/expedientes/${expedienteId}`, payload);
            toast.success(`${roleToAssign === "juez" ? "Juez" : "Relator"} asignado correctamente`);
            setIsAssignOpen(false);
            if (onUpdate) onUpdate();
        } catch (error: any) {
            console.error(error);
            toast.error(error.response?.data?.error || "Error al asignar funcionario");
        } finally {
            setIsLoading(false);
            setSelectedOfficialId("");
            // Reset shared fields
            setObservation("");
            setMovementDate("");
        }
    };

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                    <Button variant="ghost" className="h-8 w-8 p-0">
                        <span className="sr-only">Abrir menú</span>
                        <MoreHorizontal className="h-4 w-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); router.push(`/dashboard/expedientes/${expedienteId}`); }}>
                        <Eye className="mr-2 h-4 w-4" />
                        Ver Detalle
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setIsStatusOpen(true); }}>
                        <ArrowRightLeft className="mr-2 h-4 w-4" />
                        Cambiar Estado
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setRoleToAssign("juez"); setIsAssignOpen(true); }}>
                        <UserPlus className="mr-2 h-4 w-4" />
                        Asignar Juez
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setRoleToAssign("relator"); setIsAssignOpen(true); }}>
                        <UserPlus className="mr-2 h-4 w-4" />
                        Asignar Relator
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>

            {/* Dialog: Change Status */}
            <Dialog open={isStatusOpen} onOpenChange={setIsStatusOpen}>
                <DialogContent onClick={(e) => e.stopPropagation()}>
                    <DialogHeader>
                        <DialogTitle>Cambiar Estado del Expediente</DialogTitle>
                        <DialogDescription>
                            Esta acción registrará un movimiento en el historial.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label>Nuevo Estado</Label>
                            <Select onValueChange={setNewStatusId} value={newStatusId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Seleccionar estado..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {estados.map((estado) => (
                                        <SelectItem key={estado.id} value={estado.id.toString()}>
                                            {estado.nombre}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-2">
                            <Label>Fecha del Cambio</Label>
                            <Input
                                type="datetime-local"
                                value={movementDate}
                                onChange={(e) => setMovementDate(e.target.value)}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label>Observación (Opcional)</Label>
                            <Textarea
                                placeholder="Motivo del cambio..."
                                value={observation}
                                onChange={(e) => setObservation(e.target.value)}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsStatusOpen(false)}>Cancelar</Button>
                        <Button onClick={handleStatusChange} disabled={isLoading || !newStatusId}>
                            {isLoading ? "Guardando..." : "Confirmar Cambio"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Dialog: Assign Official */}
            <Dialog open={isAssignOpen} onOpenChange={setIsAssignOpen}>
                <DialogContent onClick={(e) => e.stopPropagation()}>
                    <DialogHeader>
                        <DialogTitle>Asignar {roleToAssign === "juez" ? "Juez" : "Relator"}</DialogTitle>
                        <DialogDescription>
                            Seleccione el funcionario responsable.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label>Funcionario</Label>
                            <Select value={selectedOfficialId} onValueChange={setSelectedOfficialId}>
                                <SelectTrigger>
                                    <SelectValue placeholder={`Seleccionar ${roleToAssign === "juez" ? "Juez" : "Relator"}`} />
                                </SelectTrigger>
                                <SelectContent>
                                    {roleToAssign === "juez"
                                        ? jueces.map(j => <SelectItem key={j.id} value={j.id.toString()}>{j.nombre}</SelectItem>)
                                        : relatores.map(r => <SelectItem key={r.id} value={r.id.toString()}>{r.nombre}</SelectItem>)
                                    }
                                </SelectContent>
                            </Select>

                            {/* Add Date and Reason inputs specifically for Relator */}
                            {roleToAssign === "relator" && (
                                <>
                                    <div className="grid gap-2">
                                        <Label>Fecha de Asignación</Label>
                                        <Input
                                            type="datetime-local"
                                            value={movementDate}
                                            onChange={(e) => setMovementDate(e.target.value)}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label>Motivo / Observación</Label>
                                        <Textarea
                                            placeholder="Motivo de la asignación..."
                                            value={observation}
                                            onChange={(e) => setObservation(e.target.value)}
                                        />
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsAssignOpen(false)}>Cancelar</Button>
                        <Button onClick={handleAssign} disabled={isLoading || !selectedOfficialId}>
                            {isLoading ? "Asignando..." : "Confirmar Asignación"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
