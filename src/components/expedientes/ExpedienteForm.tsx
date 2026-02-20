import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import axios from "axios";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Save, UserPlus, Pencil, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

const expedienteSchema = z.object({
    numero: z.string().min(1, "El número de expediente es obligatorio"),
    anio: z.string().min(4, "El año es obligatorio").max(4),
    incidente: z.string().optional(),
    caratula: z.string().min(1, "La carátula es obligatoria"),
    juzgado_id: z.string().min(1, "El juzgado es obligatorio"),
    delito_id: z.string().min(1, "El delito es obligatorio"),
    fecha_ingreso: z.string().min(1, "La fecha es obligatoria"),
    es_unipersonal: z.boolean().optional(),
    juez_unipersonal_id: z.string().optional(),
}).refine(data => {
    if (data.es_unipersonal && !data.juez_unipersonal_id) {
        return false;
    }
    return true;
}, {
    message: "Debe seleccionar un juez para trámite unipersonal",
    path: ["juez_unipersonal_id"],
});

type ExpedienteFormValues = z.infer<typeof expedienteSchema>;

interface ExpedienteFormProps {
    initialData?: any;
    extraFooterContent?: React.ReactNode;
}

export function ExpedienteForm({ initialData, extraFooterContent }: ExpedienteFormProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [juzgados, setJuzgados] = useState<any[]>([]);
    const [delitos, setDelitos] = useState<any[]>([]);

    // State Management
    const [estados, setEstados] = useState<any[]>([]);
    const [isStateOpen, setIsStateOpen] = useState(false);
    const [selectedStateId, setSelectedStateId] = useState("");
    const [stateDate, setStateDate] = useState("");
    const [stateObservation, setStateObservation] = useState("");

    // Assignment States (Restored)
    const [jueces, setJueces] = useState<any[]>([]);
    const [relatores, setRelatores] = useState<any[]>([]);
    const [isAssignOpen, setIsAssignOpen] = useState(false);
    const [roleToAssign, setRoleToAssign] = useState<"juez" | "relator">("juez");
    const [selectedOfficialId, setSelectedOfficialId] = useState("");
    const [movementDate, setMovementDate] = useState("");
    const [observation, setObservation] = useState("");

    const [isEditing, setIsEditing] = useState(!initialData);
    const router = useRouter();

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        formState: { errors },
    } = useForm<ExpedienteFormValues>({
        resolver: zodResolver(expedienteSchema),
        defaultValues: initialData ? {
            ...initialData,
            numero: initialData.numero?.toString() || "",
            anio: initialData.anio?.toString() || "",
            juzgado_id: initialData.juzgado_id?.toString() || "",
            delito_id: initialData.delito_id?.toString() || "",
            incidente: initialData.incidente || "",
            es_unipersonal: initialData.es_unipersonal || false,
            juez_unipersonal_id: initialData.juez_unipersonal_id?.toString() || "",
        } : {
            numero: "",
            anio: new Date().getFullYear().toString(),
            incidente: "",
            caratula: "",
            juzgado_id: "",
            delito_id: "",
            fecha_ingreso: new Date().toISOString().split("T")[0],
            es_unipersonal: false,
            juez_unipersonal_id: "",
        },
    });

    const esUnipersonal = watch("es_unipersonal");

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [juzgadosRes, delitosRes, juecesRes, relatoresRes, estadosRes] = await Promise.all([
                    axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/juzgados`),
                    axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/delitos`),
                    axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/jueces`),
                    axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/relatores`),
                    axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/estados`)
                ]);
                setJuzgados(juzgadosRes.data);
                setDelitos(delitosRes.data);
                setJueces(juecesRes.data);
                setRelatores(relatoresRes.data);
                setEstados(estadosRes.data);
            } catch (error) {
                console.error("Error loading auxiliary data", error);
                toast.error("Error al cargar listados auxiliares");
            }
        };
        fetchData();
    }, []);

    // ... handleAssign logic ...
    const handleAssign = async () => {
        if (!selectedOfficialId) return;
        setIsLoading(true);
        try {
            const payload: any = {};
            if (roleToAssign === "juez") {
                payload.juez_id = parseInt(selectedOfficialId);
                // Include assignment details for Juez
                if (movementDate) payload.fecha_asignacion_juez = movementDate;
                if (observation) payload.motivo_asignacion_juez = observation;
            } else {
                payload.relator_id = parseInt(selectedOfficialId);
                // Include assignment details for Relator
                if (movementDate) payload.fecha_asignacion_relator = movementDate;
                if (observation) payload.motivo_asignacion_relator = observation;
            }

            await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/expedientes/${initialData.id}`, payload);
            toast.success(`${roleToAssign === "juez" ? "Juez" : "Relator"} asignado correctamente`);
            setIsAssignOpen(false);

            router.refresh();

        } catch (error: any) {
            console.error(error);
            toast.error(error.response?.data?.error || "Error al asignar funcionario");
        } finally {
            setIsLoading(false);
            setSelectedOfficialId("");
            setObservation("");
            setMovementDate("");
        }
    };

    // Handle State Change
    const handleStateChange = async () => {
        if (!selectedStateId) return;
        setIsLoading(true);
        try {
            const payload: any = {
                estado_actual_id: parseInt(selectedStateId),
                motivo_estado: stateObservation,
                fecha_estado: stateDate
            };

            await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/expedientes/${initialData.id}`, payload);
            toast.success("Estado actualizado correctamente");
            setIsStateOpen(false);
            router.refresh();
        } catch (error: any) {
            console.error(error);
            toast.error(error.response?.data?.error || "Error al cambiar de estado");
        } finally {
            setIsLoading(false);
            setSelectedStateId("");
            setStateObservation("");
            setStateDate("");
        }
    };

    const openStateDialog = () => {
        // Default date logic
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        setStateDate(now.toISOString().slice(0, 16));
        setIsStateOpen(true);
    };

    // Open dialog helper
    const openAssignDialog = (role: "juez" | "relator") => {
        setRoleToAssign(role);

        // Default date logic
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        setMovementDate(now.toISOString().slice(0, 16));

        setIsAssignOpen(true);
    };

    const onSubmit = async (data: ExpedienteFormValues) => {
        setIsLoading(true);
        try {
            // Clean Payload
            const payload = {
                ...data,
                numero: parseInt(data.numero),
                anio: parseInt(data.anio),
                juzgado_id: parseInt(data.juzgado_id),
                delito_id: parseInt(data.delito_id),
                // Handle optional empty strings
                incidente: data.incidente ? data.incidente : null,
                juez_unipersonal_id: data.juez_unipersonal_id ? parseInt(data.juez_unipersonal_id) : null,
                es_unipersonal: !!data.es_unipersonal
            };

            console.log("Submitting Payload:", payload);

            if (initialData) {
                await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/expedientes/${initialData.id}`, payload);
                toast.success("Expediente actualizado correctamente");
            } else {
                await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/expedientes`, payload);
                toast.success("Expediente creado correctamente");
            }

            router.push("/dashboard/expedientes");
            router.refresh(); // Refresh server components if any (not strictly needed here since we use client fetch)
        } catch (error) {
            console.error(error);
            toast.error("Error al guardar el expediente");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <Card className="border shadow-sm">
                <CardHeader className="bg-muted/40 pb-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle className="text-xl text-primary">{initialData ? "Detalles del Expediente" : "Nuevo Expediente"}</CardTitle>
                            <CardDescription>Información general y estado actual.</CardDescription>
                        </div>
                        {initialData && (
                            <div className="flex gap-4">
                                <div className="flex flex-col items-center min-w-[150px]">
                                    <span className="text-xs text-muted-foreground uppercase font-semibold mb-1">Estado Actual</span>
                                    <div className="flex items-center gap-2">
                                        <Button size="icon" variant="ghost" className="h-6 w-6 text-muted-foreground hover:text-primary" onClick={openStateDialog}>
                                            <Pencil className="h-3 w-3" />
                                        </Button>
                                        <div className="flex items-baseline gap-1">
                                            <span className="text-base font-bold text-primary">
                                                {initialData.EstadoActual?.nombre || initialData.estado || "Ingresado"}
                                            </span>
                                            <span className="text-xs text-muted-foreground font-bold">
                                                ({initialData.fecha_estado ? new Date(initialData.fecha_estado).toLocaleDateString() : ""})
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div className="w-px h-8 bg-border my-auto"></div>
                                <div className="flex flex-col items-end">
                                    <span className="text-xs text-muted-foreground uppercase font-semibold mb-1">Juez Asignado</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-medium">
                                            {initialData.Juez ? `${initialData.Juez.nombre} ${initialData.Juez.apellido || ""}` : "Sin Asignar"}
                                        </span>
                                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => openAssignDialog("juez")}>
                                            <Pencil className="h-3 w-3" />
                                        </Button>
                                    </div>
                                </div>
                                <div className="w-px h-8 bg-border my-auto"></div>
                                <div className="flex flex-col items-end">
                                    <span className="text-xs text-muted-foreground uppercase font-semibold mb-1">Relator Asignado</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-medium">
                                            {initialData.Relator ? `${initialData.Relator.nombre} ${initialData.Relator.apellido || ""}` : "Sin Asignar"}
                                        </span>
                                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => openAssignDialog("relator")}>
                                            <Pencil className="h-3 w-3" />
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </CardHeader>
                <form onSubmit={handleSubmit(onSubmit)}>
                    <CardContent className="space-y-4 pt-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="numero">Número</Label>
                                <Input id="numero" placeholder="123" {...register("numero")} disabled={!isEditing || isLoading} />
                                {errors.numero && <span className="text-xs text-destructive">{errors.numero.message}</span>}
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="anio">Año</Label>
                                <Input id="anio" placeholder="2026" {...register("anio")} disabled={!isEditing || isLoading} />
                                {errors.anio && <span className="text-xs text-destructive">{errors.anio.message}</span>}
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="incidente">Incidente (Opcional)</Label>
                                <Input id="incidente" placeholder="Inc1" {...register("incidente")} disabled={!isEditing || isLoading} />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="caratula">Carátula</Label>
                            <Input id="caratula" placeholder="APELLIDO, NOMBRE S/ DELITO" {...register("caratula")} disabled={!isEditing || isLoading} />
                            {errors.caratula && <span className="text-xs text-destructive">{errors.caratula.message}</span>}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Juzgado de Origen</Label>
                                <Select
                                    onValueChange={(val) => setValue("juzgado_id", val)}
                                    defaultValue={initialData?.juzgado_id?.toString()}
                                    disabled={!isEditing || isLoading}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Seleccione Juzgado" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {juzgados.map(j => (
                                            <SelectItem key={j.id} value={j.id.toString()}>{j.nombre}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.juzgado_id && <span className="text-xs text-destructive">{errors.juzgado_id.message}</span>}
                            </div>

                            <div className="space-y-2">
                                <Label>Delito</Label>
                                <Select
                                    onValueChange={(val) => setValue("delito_id", val)}
                                    defaultValue={initialData?.delito_id?.toString()}
                                    disabled={!isEditing || isLoading}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Seleccione Delito" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {delitos.map(d => (
                                            <SelectItem key={d.id} value={d.id.toString()}>{d.nombre}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.delito_id && <span className="text-xs text-destructive">{errors.delito_id.message}</span>}
                            </div>
                        </div>

                        <div className="flex flex-col gap-4 p-4 border rounded-md bg-muted/20">
                            <div className="flex items-center space-x-2">
                                <Checkbox
                                    id="es_unipersonal"
                                    checked={watch("es_unipersonal")}
                                    onCheckedChange={(checked) => setValue("es_unipersonal", checked as boolean)}
                                    disabled={!isEditing || isLoading}
                                />
                                <Label htmlFor="es_unipersonal" className="font-semibold cursor-pointer">
                                    Trámite Unipersonal
                                </Label>
                            </div>

                            {esUnipersonal && (
                                <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                                    <Label className="text-emerald-700 font-semibold">
                                        Juez Unipersonal Asignado
                                    </Label>
                                    <Select
                                        onValueChange={(val) => setValue("juez_unipersonal_id", val)}
                                        defaultValue={initialData?.juez_unipersonal_id?.toString()}
                                        value={watch("juez_unipersonal_id")}
                                        disabled={!isEditing || isLoading}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Seleccione Juez Responsable" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {jueces.map(j => (
                                                <SelectItem key={j.id} value={j.id.toString()}>
                                                    {j.apellido}, {j.nombre}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {errors.juez_unipersonal_id && <span className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" /> {errors.juez_unipersonal_id.message}</span>}
                                    <p className="text-xs text-muted-foreground mt-1">
                                        * Al activar esta opción, el expediente solo podrá circular hacia la vocalía del juez seleccionado.
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="fecha_ingreso">Fecha de Ingreso</Label>
                            <Input type="date" id="fecha_ingreso" {...register("fecha_ingreso")} disabled={!isEditing || isLoading} />
                            {errors.fecha_ingreso && <span className="text-xs text-destructive">{errors.fecha_ingreso.message}</span>}
                        </div>
                    </CardContent>
                    <CardFooter className="flex justify-between items-center pt-6">
                        <div className="flex gap-2">
                            {extraFooterContent}
                        </div>
                        <div className="flex gap-2">
                            {(!isEditing || !initialData) && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => router.back()}
                                    disabled={isLoading}
                                >
                                    Volver
                                </Button>
                            )}
                            {initialData && !isEditing && (
                                <Button
                                    type="button"
                                    onClick={(e) => { e.preventDefault(); setIsEditing(true); }}
                                >
                                    Cambiar Datos
                                </Button>
                            )}
                            {isEditing && (
                                <Button type="submit" disabled={isLoading}>
                                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    <Save className="mr-2 h-4 w-4" />
                                    {initialData ? "Guardar Cambios" : "Crear Expediente"}
                                </Button>
                            )}
                            {isEditing && initialData && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => setIsEditing(false)}
                                    disabled={isLoading}
                                >
                                    Cancelar
                                </Button>
                            )}
                        </div>
                    </CardFooter>
                </form>
            </Card>

            {/* Assignment Dialog included in Form */}
            < Dialog open={isAssignOpen} onOpenChange={setIsAssignOpen} >
                <DialogContent>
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
                                        ? jueces.map(j => <SelectItem key={j.id} value={j.id.toString()}>{j.nombre} {j.apellido}</SelectItem>)
                                        : relatores.map(r => <SelectItem key={r.id} value={r.id.toString()}>{r.apellido}, {r.nombre} ({r.iniciales || ""})</SelectItem>)
                                    }
                                </SelectContent>
                            </Select>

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
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsAssignOpen(false)}>Cancelar</Button>
                        <Button onClick={handleAssign} disabled={isLoading || !selectedOfficialId}>
                            {isLoading ? "Asignando..." : "Confirmar Asignación"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog >

            {/* Change State Dialog */}
            < Dialog open={isStateOpen} onOpenChange={setIsStateOpen} >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Cambiar Estado del Expediente</DialogTitle>
                        <DialogDescription>
                            Seleccione el nuevo estado para registrar el movimiento.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label>Nuevo Estado</Label>
                            <Select value={selectedStateId} onValueChange={setSelectedStateId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Seleccionar Estado" />
                                </SelectTrigger>
                                <SelectContent>
                                    {estados.map(e => (
                                        <SelectItem key={e.id} value={e.id.toString()}>{e.nombre}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-2">
                            <Label>Fecha del Cambio</Label>
                            <Input
                                type="datetime-local"
                                value={stateDate}
                                onChange={(e) => setStateDate(e.target.value)}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label>Motivo / Detalle</Label>
                            <Textarea
                                placeholder="Motivo del cambio de estado..."
                                value={stateObservation}
                                onChange={(e) => setStateObservation(e.target.value)}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsStateOpen(false)}>Cancelar</Button>
                        <Button onClick={handleStateChange} disabled={isLoading || !selectedStateId}>
                            {isLoading ? "Guardando..." : "Confirmar Cambio"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog >
        </>
    );
}
