"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Check, Loader2, Save, Shuffle, AlertCircle, Search, ArrowRight, X } from "lucide-react";
import { toast } from "sonner";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Label } from "@/components/ui/label";

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export default function SorteoPage() {
    const router = useRouter();
    const [step, setStep] = useState<"selection" | "proposal" | "result">("selection");
    const [isLoading, setIsLoading] = useState(false);

    // Selection State
    const [expedientes, setExpedientes] = useState<any[]>([]);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusMap, setStatusMap] = useState<Record<string, number>>({});

    // Proposal State
    const [proposal, setProposal] = useState<any[]>([]);
    const [relatores, setRelatores] = useState<any[]>([]);
    const [jueces, setJueces] = useState<any[]>([]);
    const [proposalSearchTerm, setProposalSearchTerm] = useState(""); /* NEW STATE */

    // ... (rest of state) ...

    /* UI Rendering Logic for Groups */
    // Helper to filter proposal items
    const getFilteredProposalGroups = () => {
        let items = proposal;
        if (proposalSearchTerm) {
            const term = proposalSearchTerm.toLowerCase();
            items = items.filter(i =>
                i.expediente_numero.toLowerCase().includes(term) ||
                i.caratula.toLowerCase().includes(term)
            );
        }

        const groups = items.reduce((acc: any, item: any) => {
            const judgeId = item.juez_sugerido_id;
            const key = judgeId ? judgeId.toString() : 'unassigned';
            if (!acc[key]) acc[key] = { id: judgeId, items: [] };
            acc[key].items.push(item);
            return acc;
        }, {});

        return Object.values(groups);
    };

    // Status Change Modal State
    const [isChangeStatusOpen, setIsChangeStatusOpen] = useState(false);
    const [expedienteToChange, setExpedienteToChange] = useState<any>(null);
    const [motivoCambio, setMotivoCambio] = useState("");
    const [fechaCambio, setFechaCambio] = useState<string>("");

    // Add Modal State
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [addSelectionIds, setAddSelectionIds] = useState<number[]>([]);
    const [addSearchTerm, setAddSearchTerm] = useState("");

    // Draft State
    const [draftId, setDraftId] = useState<number | null>(null);
    const [hasDraft, setHasDraft] = useState(false);
    const [draftDate, setDraftDate] = useState<string | null>(null);

    useEffect(() => {
        checkDraft();
    }, []);

    const checkDraft = async () => {
        try {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/sorteos/borrador`);
            if (res.status === 200 && res.data) {
                setHasDraft(true);
                setDraftId(res.data.id);
                // AUTO-REDIRECT TO PROPOSAL STEP
                const draft = res.data;
                const mappedProposal = draft.Detalles.map((d: any) => ({
                    expediente_id: d.expediente_id,
                    expediente_numero: d.Expediente ? `${d.Expediente.numero}/${d.Expediente.anio}${d.Expediente.incidente ? `/${d.Expediente.incidente}` : ''}` : '?',
                    caratula: d.Expediente?.caratula || '',
                    juez_sugerido_id: d.juez_sugerido_id,
                    relator_sugerido_id: d.relator_sugerido_id,
                    tipo_asignacion: d.tipo_asignacion,
                    motivo: d.juez_sugerido_id ? (d.tipo_asignacion === 'Manual' ? 'Manual' : d.tipo_asignacion) : 'Pendiente'
                }));
                // Also update selectedIds to match draft for tracking (although less used now in Step 1)
                setSelectedIds(draft.Detalles.map((d: any) => d.expediente_id));
                setProposal(mappedProposal);

                setStep("proposal");
                setDraftDate(draft.fecha);
                toast.info(`Retomando borrador del ${format(new Date(draft.fecha), "dd/MM/yyyy HH:mm")}`);
            }
        } catch (error) {
            console.error("Error checking draft", error);
        }
    };

    const handleResumeDraft = async () => {
        // Logic updated in checkDraft mostly, but if manually triggered:
        await checkDraft();
    };

    // Remove single item from draft
    const handleRemoveExpediente = async (expId: number) => {
        if (!draftId) return;

        const newSelection = selectedIds.filter(id => id !== expId);
        setSelectedIds(newSelection);

        // Trigger minimal sync
        // We can do optimistic UI update before sync for speed
        const newProposal = proposal.filter(p => p.expediente_id !== expId);
        setProposal(newProposal);

        try {
            await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/sorteos/${draftId}/sync`, {
                expedientes: newSelection
            });
            toast.success("Expediente eliminado del sorteo");
        } catch (error) {
            toast.error("Error al sincronizar");
            // Revert? checkDraft();
        }
    };

    // State for Preview
    const [previewMode, setPreviewMode] = useState(false);
    const [previewItems, setPreviewItems] = useState<any[]>([]);

    // Handler for changing judge in Preview
    const handlePreviewJudgeChange = (expedienteId: number, juezId: string) => {
        setPreviewItems(prev => prev.map(item => {
            if (item.expediente_id === expedienteId) {
                const j = jueces.find(x => x.id === parseInt(juezId));
                return {
                    ...item,
                    juez_sugerido_id: parseInt(juezId),
                    JuezSugerido: j, // Update display
                    tipo_asignacion: 'Manual' // Force Manual
                };
            }
            return item;
        }));
    };

    const handleAddExpedientesToDraft = async () => {
        // Common Validation
        if (addSelectionIds.length === 0) return;

        // 1. CONFIRMATION STEP (Apply logic)
        if (previewMode) {
            setIsLoading(true);
            try {
                // Prepare Payload: Mix of IDs (existing) + Objects (new ones with potential overrides)
                const currentIds = proposal.map(p => p.expediente_id);

                // For new items, we use the 'previewItems' state which has the user's choices
                const additionsPayload = previewItems.map(item => ({
                    id: item.expediente_id,
                    juez_sugerido_id: item.juez_sugerido_id,
                    relator_sugerido_id: item.relator_sugerido_id
                }));

                // Combine: existing IDs + new Objects
                // Backend 'targetExpedienteIds' can handle mixed array now
                const totalPayload = [...currentIds, ...additionsPayload];

                const res = await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/sorteos/${draftId}/sync`, {
                    expedientes: totalPayload,
                    simulate: false
                });

                // Update Main Proposal
                const draft = res.data;
                const mappedProposal = draft.Detalles.map((d: any) => ({
                    expediente_id: d.expediente_id,
                    expediente_numero: d.Expediente ? `${d.Expediente.numero}/${d.Expediente.anio}${d.Expediente.incidente ? `/${d.Expediente.incidente}` : ''}` : '?',
                    caratula: d.Expediente?.caratula || '',
                    juez_sugerido_id: d.juez_sugerido_id,
                    relator_sugerido_id: d.relator_sugerido_id,
                    tipo_asignacion: d.tipo_asignacion,
                    motivo: d.juez_sugerido_id ? (d.tipo_asignacion === 'Manual' ? 'Manual' : d.tipo_asignacion) : 'Agregado Manualmente'
                }));

                setProposal(mappedProposal);

                // Cleanup
                setPreviewMode(false);
                setPreviewItems([]);
                setIsAddModalOpen(false);
                setAddSelectionIds([]);
                setAddSearchTerm("");
                toast.success("Expedientes agregados correctamente");

            } catch (error) {
                toast.error("Error al confirmar adición");
            } finally {
                setIsLoading(false);
            }
            return;
        }

        // 2. SIMULATION STEP
        const invalidSelected = expedientes.filter(e =>
            addSelectionIds.includes(e.id) &&
            !((e.EstadoActual?.nombre || "").toLowerCase().includes('resolver'))
        );

        if (invalidSelected.length > 0) {
            return toast.error(`No puede agregar expedientes en estado "Ingresado". Cámbielos a "Autos a Resolver" primero.`);
        }

        setIsLoading(true);
        try {
            const currentIds = proposal.map(p => p.expediente_id);
            const newTotalIds = Array.from(new Set([...currentIds, ...addSelectionIds]));

            const res = await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/sorteos/${draftId}/sync`, {
                expedientes: newTotalIds,
                simulate: true
            });

            // Expected Result: {toAdd: [ {expediente_id, JuezSugerido, ... } ], toRemove: [] }
            const { toAdd } = res.data;

            // Need to map 'toAdd' details to include visual info (Caratula/Numero)
            // 'toAdd' has expediente_id. We can find the rest in 'expedientes' state.
            const enrichedPreview = toAdd.map((item: any) => {
                const expInfo = expedientes.find(e => e.id === item.expediente_id);
                return {
                    ...item,
                    expediente: expInfo
                };
            });

            setPreviewItems(enrichedPreview);
            setPreviewMode(true);

        } catch (error) {
            console.error(error);
            toast.error("Error al simular asignación");
        } finally {
            setIsLoading(false);
        }
    };

    // Close Handler to reset mode
    const handleCloseAddModal = () => {
        setIsAddModalOpen(false);
        setTimeout(() => {
            setPreviewMode(false);
            setPreviewItems([]);
        }, 300);
    };

    const handleDiscardDraft = async () => {
        try {
            await axios.delete(`${process.env.NEXT_PUBLIC_API_URL}/sorteos/${draftId}`);
            setHasDraft(false);
            setDraftId(null);
            setSelectedIds([]); // Clear selection on discard
            setProposal([]);
            setStep("selection"); // Go back to step 1
            toast.success("Borrador descartado. Puede iniciar un nuevo sorteo.");
        } catch (error) {
            toast.error("Error al descartar el borrador");
        }
    };
    /* NO CHANGE UP TO HERE */
    /* UI CHANGE BELOW */

    // ... inside render:
    /*
     We need to locate the Table for Preview (lines 906 approx) and replace TableRow.
     Wait, I cannot inject the render function here. 
     I am replacing the FUNCTION LOGIC block first (lines 133-255 approx)
     The UI replacement will be a separate call or I need to do it all now?
     I am replacing lines 133-255 (Logic) AND I need to replace the Table Row rendering later.
     Let's handle LOGIC first.
    */

    const [isSavingStatus, setIsSavingStatus] = useState(false);

    useEffect(() => {
        fetchInitialData();
    }, []);

    const fetchInitialData = async () => {
        setIsLoading(true);
        try {
            // 1. Fetch Status Map to know IDs
            const statusRes = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/estados`);
            const map = statusRes.data.reduce((acc: any, curr: any) => ({ ...acc, [curr.nombre.toLowerCase()]: curr.id }), {});
            setStatusMap(map);

            const resolverId = map['a resolver'] || map['autos a resolver'];
            const ingresadoId = map['ingresado'];

            if (!resolverId || !ingresadoId) {
                console.warn("Could not find status IDs for 'A Resolver' or 'Ingresado'");
            }

            // 2. Fetch Both Lists (Parallel)
            // Filter: Juez must be NULL (juez_id: 'sin_juez')
            const [resResolver, resIngresado] = await Promise.all([
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/expedientes`, { params: { estado_actual_id: resolverId, juez_id: 'sin_juez', limit: 100 } }),
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/expedientes`, { params: { estado_actual_id: ingresadoId, juez_id: 'sin_juez', limit: 100 } })
            ]);

            const allExpedientes = [
                ...(resResolver.data.expedientes || []),
                ...(resIngresado.data.expedientes || [])
            ];

            // Sort by Date DESC
            allExpedientes.sort((a, b) => new Date(b.fecha_ingreso).getTime() - new Date(a.fecha_ingreso).getTime());

            setExpedientes(allExpedientes);

            // 3. Fetch Catalogs (Jueces/Relatores)
            const [relRes, juezRes] = await Promise.all([
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/relatores`),
                axios.get(`${process.env.NEXT_PUBLIC_API_URL}/catalogos/jueces`)
            ]);
            setRelatores(relRes.data);
            setJueces(juezRes.data);

        } catch (error) {
            console.error(error);
            toast.error("Error al cargar datos iniciales");
        } finally {
            setIsLoading(false);
        }
    };

    // --- Helpers ---
    const getJuezLabel = (id: number | null) => {
        if (!id) return "Sin asignar";
        const j = jueces.find(x => x.id === id);
        return j ? `${j.apellido}, ${j.nombre}` : `ID ${id}`;
    };

    const getStatusColor = (statusName: string) => {
        const lower = statusName?.toLowerCase() || "";
        if (lower.includes('resolver')) return "bg-orange-500 hover:bg-orange-600";
        if (lower.includes('ingresado')) return "bg-blue-500 hover:bg-blue-600";
        return "bg-slate-500";
    };

    // --- Filter Logic ---
    const filteredExpedientes = expedientes.filter(exp => {
        if (!searchTerm) return true;
        const term = searchTerm.toLowerCase();
        return (
            exp.numero.toString().includes(term) ||
            exp.caratula.toLowerCase().includes(term) ||
            (exp.EstadoActual?.nombre || "").toLowerCase().includes(term)
        );
    });

    // --- Handlers ---
    const toggleSelection = (id: number) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    const toggleAll = () => {
        if (selectedIds.length === filteredExpedientes.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(filteredExpedientes.map(e => e.id));
        }
    };

    /* --- UPDATED GENERATE LOGIC --- */
    const handleGenerateProposal = async () => {
        if (selectedIds.length === 0) return toast.warning("Seleccione al menos un expediente");

        // Validation: Check statuses (Same as before)
        const invalidExpedientes = expedientes.filter(e => selectedIds.includes(e.id) && e.EstadoActual?.nombre?.toLowerCase() === 'ingresado');

        if (invalidExpedientes.length > 0) {
            return toast.error(`Hay ${invalidExpedientes.length} expediente(s) en estado "Ingresado". Deben estar en "Autos a Resolver" para sortear.`);
        }

        setIsLoading(true);
        try {
            let res;
            if (hasDraft && draftId) {
                // UPDATE EXISTING DRAFT
                res = await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/sorteos/${draftId}/sync`, {
                    expedientes: selectedIds
                });

                // Response is the full Sorteo object. need to map it to proposal format.
                const draft = res.data;
                const mappedProposal = draft.Detalles.map((d: any) => ({
                    expediente_id: d.expediente_id,
                    expediente_numero: d.Expediente ? `${d.Expediente.numero}/${d.Expediente.anio}${d.Expediente.incidente ? `/${d.Expediente.incidente}` : ''}` : '?',
                    caratula: d.Expediente?.caratula || '',
                    juez_sugerido_id: d.juez_sugerido_id,
                    relator_sugerido_id: d.relator_sugerido_id,
                    tipo_asignacion: d.tipo_asignacion,
                    motivo: d.juez_sugerido_id ? (d.tipo_asignacion === 'Manual' ? 'Manual' : d.tipo_asignacion) : 'Pendiente'
                }));
                setProposal(mappedProposal);
                toast.success("Borrador actualizado correctamente");

            } else {
                // NEW PROPOSAL
                res = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/sorteos/propuesta`, {
                    expedientes: selectedIds
                });
                const initProposal = res.data;
                setProposal(initProposal);

                // AUTO-SAVE AS DRAFT to persist state
                const saveRes = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/sorteos`, {
                    items: initProposal
                });
                setDraftId(saveRes.data.id);
                setHasDraft(true);
                setDraftDate(saveRes.data.fecha);
            }

            setStep("proposal");
        } catch (error) {
            console.error(error);
            toast.error("Error al generar propuesta");
        } finally {
            setIsLoading(false);
        }
    };

    const handleRelatorChange = (idx: number, relatorId: string) => {
        const newProposal = [...proposal];
        newProposal[idx].relator_sugerido_id = relatorId === "none" ? null : parseInt(relatorId);
        newProposal[idx].tipo_asignacion = "Manual";
        setProposal(newProposal);
    };

    const handleJudgeChange = (idx: number, juezId: string) => {
        const newProposal = [...proposal];
        newProposal[idx].juez_sugerido_id = parseInt(juezId);
        newProposal[idx].tipo_asignacion = "Manual";
        setProposal(newProposal);
    };

    const handleConfirmSorteo = async (confirm: boolean) => {
        setIsLoading(true);
        try {
            const saveRes = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/sorteos`, {
                items: proposal
            });
            const sorteoId = saveRes.data.id;

            if (confirm) {
                await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/sorteos/${sorteoId}/confirmar`);
                toast.success("Sorteo confirmado con éxito");
                setStep("result");
            } else {
                toast.success("Borrador guardado exitosamente");
                setStep("selection");
                setSelectedIds([]);
            }
        } catch (error) {
            console.error(error);
            toast.error("Error al procesar el sorteo");
        } finally {
            setIsLoading(false);
        }
    };

    // Helper for Relator Initials (PDF)
    const getRelatorInitials = (id: number | null) => {
        if (!id) return "-";
        const r = relatores.find(x => x.id === id);
        if (!r) return `ID ${id}`;
        // Initials: First letter of First Name + First letter of Last Name (or just First letter of each word in Last Name?)
        // Usually "N. A." (Nombre Apellido) -> "N.A."
        const nameInit = r.nombre ? r.nombre.charAt(0) : "";
        const surInit = r.apellido ? r.apellido.charAt(0) : "";
        return `${surInit}.${nameInit}.`.toUpperCase();
    };

    const downloadPDF = () => {
        // Group by Judge logic
        const groups = proposal.reduce((acc: any, item: any) => {
            const judgeId = item.juez_sugerido_id;
            const key = judgeId ? judgeId.toString() : 'unassigned';
            if (!acc[key]) acc[key] = { id: judgeId, items: [] };
            acc[key].items.push(item);
            return acc;
        }, {});

        const doc = new jsPDF({ orientation: "landscape" });
        const dateStr = format(new Date(), "dd/MM/yyyy HH:mm");

        let index = 0;
        const keys = Object.keys(groups);

        keys.forEach((key) => {
            const group = groups[key];
            const judgeName = group.id ? getJuezLabel(group.id) : "Sin Asignar";

            if (index > 0) {
                doc.addPage();
            }
            index++;

            let yPos = 15;

            // Header
            doc.setFontSize(14);
            doc.text(`Propuesta de Sorteo - Penal`, 14, yPos);
            doc.setFontSize(10);
            doc.text(`Fecha: ${dateStr}`, 270, yPos, { align: 'right' }); // Right align-ish

            yPos += 10;
            doc.setFontSize(12);
            doc.text(`Vocal: ${judgeName}`, 14, yPos);
            doc.text(`Cantidad: ${group.items.length}`, 270, yPos, { align: 'right' });

            // Table Data
            const tableData = group.items.map((item: any) => {
                let criterio = item.tipo_asignacion;
                if (criterio === 'Equidad') criterio = 'Automático';
                if (criterio === 'Familia') criterio = 'Asignación Previa';

                return [
                    item.expediente_numero,
                    item.caratula,
                    criterio,
                    item.relator_sugerido_id ? getRelatorInitials(item.relator_sugerido_id) : '-'
                ];
            });

            // AutoTable with FIXED Column Widths
            autoTable(doc, {
                startY: yPos + 5,
                head: [['Expediente', 'Carátula', 'Criterio', 'Relator']],
                body: tableData,
                theme: 'grid',
                styles: { fontSize: 10, cellPadding: 3 },
                headStyles: { fillColor: [41, 128, 185], halign: 'center' },
                columnStyles: {
                    0: { cellWidth: 40, halign: 'center' }, // Expediente
                    1: { cellWidth: 'auto' }, // Caratula (Flexible)
                    2: { cellWidth: 40, halign: 'center' }, // Criterio
                    3: { cellWidth: 20, halign: 'center' }  // Relator
                },
                // Force table width to fit page margins if needed, or rely on auto.
                // Landscape A4 width ~297mm. Margins default 14mm.
            });
        });

        doc.save("propuesta_sorteo.pdf");
    };

    // Helper for Relator Label (UI)
    const getRelatorLabel = (id: number | null) => {
        if (!id) return "-";
        const r = relatores.find(x => x.id === id);
        return r ? `${r.apellido}, ${r.nombre}` : `ID ${id}`;
    };

    // --- Status Change Logic ---
    const openChangeStatusModal = (exp: any) => {
        setExpedienteToChange(exp);
        setMotivoCambio("Pase a Autos a Resolver para Sorteo");

        // Default to local current time
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        setFechaCambio(now.toISOString().slice(0, 16));

        setIsChangeStatusOpen(true);
    };

    const handleConfirmStatusChange = async () => {
        if (!expedienteToChange) return;
        setIsSavingStatus(true);
        try {
            const resolverId = statusMap['a resolver'] || statusMap['autos a resolver'];

            await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/expedientes/${expedienteToChange.id}`, {
                estado_actual_id: resolverId,
                motivo_estado: motivoCambio,
                fecha_estado: fechaCambio ? new Date(fechaCambio) : new Date()
            });

            toast.success("Estado actualizado correctamente");

            // Refresh list locally
            setExpedientes(prev => prev.map(e =>
                e.id === expedienteToChange.id
                    ? {
                        ...e,
                        EstadoActual: { ...e.EstadoActual, nombre: 'Autos a Resolver', id: resolverId },
                        fecha_estado: fechaCambio || new Date().toISOString()
                    }
                    : e
            ));

            setIsChangeStatusOpen(false);
            setExpedienteToChange(null);
        } catch (error) {
            console.error(error);
            toast.error("Error al cambiar estado");
        } finally {
            setIsSavingStatus(false);
        }
    };

    // Helper handlers for Add Modal
    const toggleAddSelection = (id: number) => {
        setAddSelectionIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">Sorteo de Causas</h2>
                    <p className="text-muted-foreground">Gestión de asignaciones de Jueces y Relatores.</p>
                </div>
                {/* Discard Button always visible if draft exists? Or mainly in Revision step */}
            </div>

            {/* DRAFT ALERT in STEP 1 only if for some reason we are there but have draft (fallback) */}
            {/* DRAFT ALERT in STEP 1 */}
            {hasDraft && step === "selection" && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4 mb-6 flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <AlertCircle className="h-5 w-5 text-yellow-600" />
                        <div>
                            <p className="text-yellow-800 font-medium">Hay un sorteo pendiente</p>
                            <p className="text-sm text-yellow-700">
                                Fecha: {draftDate ? format(new Date(draftDate), "dd MMM yyyy, HH:mm", { locale: es as any }) : '-'}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={handleDiscardDraft} disabled={isLoading}>
                            Descartar
                        </Button>
                        <Button onClick={() => setStep("proposal")}>
                            Retomar Sorteo
                        </Button>
                    </div>
                </div>
            )}

            {/* STEP 1: SELECTION (Only when no draft or discarded) */}
            {step === "selection" && (
                <Card>
                    <CardHeader>
                        <CardTitle>1. Selección de Expedientes</CardTitle>
                        <CardDescription>
                            Seleccione los expedientes a sortear. Solo se pueden sortear expedientes en estado "Autos a Resolver".
                            Seleccione los expedientes que desea incluir en el sorteo.
                        </CardDescription>

                        {/* Filters */}
                        <div className="flex gap-4 mt-4 items-center">
                            <div className="relative flex-1 max-w-sm">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    type="text"
                                    placeholder="Buscar por número o carátula..."
                                    className="pl-8"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                            <div className="text-sm text-muted-foreground">
                                {selectedIds.length} seleccionados
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border h-[500px] overflow-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-[50px]">
                                            <input
                                                type="checkbox"
                                                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                                                checked={filteredExpedientes.length > 0 && selectedIds.length === filteredExpedientes.length}
                                                onChange={toggleAll}
                                            />
                                        </TableHead>
                                        <TableHead>Número</TableHead>
                                        <TableHead>Carátula</TableHead>
                                        <TableHead>Estado</TableHead>
                                        <TableHead>Acciones</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {isLoading ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="h-24 text-center">Cargando...</TableCell>
                                        </TableRow>
                                    ) : filteredExpedientes.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="h-24 text-center">No se encontraron expedientes.</TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredExpedientes.map(exp => {
                                            const statusName = exp.EstadoActual?.nombre || "Desconocido";
                                            const isIngresado = statusName.toLowerCase().includes('ingresado');

                                            return (
                                                <TableRow key={exp.id} className={isIngresado ? "bg-muted/30" : ""}>
                                                    <TableCell>
                                                        <input
                                                            type="checkbox"
                                                            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                                                            checked={selectedIds.includes(exp.id)}
                                                            onChange={() => toggleSelection(exp.id)}
                                                        />
                                                    </TableCell>
                                                    <TableCell className="font-medium">
                                                        {exp.numero}/{exp.anio}{exp.incidente ? `/${exp.incidente}` : ""}
                                                    </TableCell>
                                                    <TableCell className="max-w-[300px] truncate" title={exp.caratula}>
                                                        {exp.caratula}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge className={getStatusColor(statusName)}>
                                                            {statusName}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        {isIngresado && (
                                                            <Button
                                                                size="icon"
                                                                variant="ghost"
                                                                className="h-8 w-8 text-muted-foreground hover:text-primary"
                                                                title="Pasar a Autos a Resolver"
                                                                onClick={() => openChangeStatusModal(exp)}
                                                                disabled={hasDraft}
                                                            >
                                                                <ArrowRight className="h-4 w-4" />
                                                            </Button>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                    </CardContent>
                </Card>
            )
            }

            {/* GENERATION BUTTON */}
            {step === "selection" && (
                <Card className="mt-6 border-dashed border-2">
                    <CardFooter className="justify-end gap-2 pt-6">
                        <Button onClick={handleGenerateProposal} disabled={selectedIds.length === 0 || isLoading}>
                            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {hasDraft ? "Actualizar y Revisar" : "Generar Propuesta"}
                        </Button>
                    </CardFooter>
                </Card>
            )}

            {/* STEP 2: PROPOSAL */}
            {
                step === "proposal" && (
                    <Card className="border-primary/50">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Shuffle className="h-5 w-5 text-primary" />
                                2. Revisión de Propuesta
                            </CardTitle>
                            <CardDescription>
                                Revise las asignaciones propuestas. Puede modificar los Relatores y Jueces manualmente.
                            </CardDescription>
                            <div className="flex flex-col items-end gap-2">
                                <div className="flex gap-2">
                                    <div className="relative w-64">
                                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            placeholder="Filtrar expediente..."
                                            className="pl-8 h-9"
                                            value={proposalSearchTerm}
                                            onChange={(e) => setProposalSearchTerm(e.target.value)}
                                        />
                                    </div>
                                    <Button variant="outline" size="sm" onClick={downloadPDF} className="h-9">
                                        Exportar PDF
                                    </Button>
                                </div>
                                <Button variant="secondary" size="sm" onClick={() => setIsAddModalOpen(true)} className="h-9">
                                    + Agregar Expediente
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="mb-4 bg-muted/50 p-4 rounded-md flex gap-2 items-start text-sm border">
                                <AlertCircle className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
                                <div className="space-y-1">
                                    <p className="font-semibold">Criterio de Asignación</p>
                                    <p className="text-muted-foreground">
                                        Los jueces para expedientes agregados manualmente aparecerán como "Sin asignar" para que usted los elija.
                                    </p>
                                </div>
                            </div>

                            <div className="rounded-md border p-2">
                                <Accordion type="multiple" defaultValue={["item-0", "item-null", "item-undefined"]} className="w-full space-y-2">

                                    {/* Group logic with Safe Fallback for NULL judges */}
                                    {getFilteredProposalGroups().map((group: any) => (
                                        <AccordionItem key={group.id || 'unassigned'} value={`item-${group.id || 'unassigned'}`} className="border rounded-md px-2">
                                            <AccordionTrigger className="hover:no-underline px-2 py-3 font-semibold text-base">
                                                <div className="flex justify-between w-full pr-4 items-center">
                                                    <span>{group.id ? getJuezLabel(group.id) : "Sin Juez Asignado"}</span>
                                                    <Badge variant={group.id ? "outline" : "destructive"}>{group.items.length} Expedientes</Badge>
                                                </div>
                                            </AccordionTrigger>
                                            <AccordionContent className="px-0 pb-2 pt-0">
                                                <div className="rounded-md border bg-card">
                                                    <Table>
                                                        <TableHeader>
                                                            <TableRow>
                                                                <TableHead>Expediente</TableHead>
                                                                <TableHead>Criterio</TableHead>
                                                                <TableHead>Juez Propuesto</TableHead>
                                                                <TableHead>Relator Propuesto</TableHead>
                                                                <TableHead></TableHead>
                                                            </TableRow>
                                                        </TableHeader>
                                                        <TableBody>
                                                            {group.items.map((item: any, idx: number) => {
                                                                // Note: idx here is local to group, we need global index for handler?
                                                                // Actually handleRelatorChange uses index of 'proposal' array?
                                                                // Let's find the original index.
                                                                const originalIndex = proposal.indexOf(item);

                                                                return (
                                                                    <TableRow key={item.expediente_id}>
                                                                        <TableCell>
                                                                            <div className="font-semibold">{item.expediente_numero}</div>
                                                                            <div className="text-xs text-muted-foreground truncate max-w-[200px]">{item.caratula}</div>
                                                                        </TableCell>
                                                                        <TableCell>
                                                                            <Badge variant={item.tipo_asignacion === 'Familia' ? 'default' : 'secondary'}>
                                                                                {item.tipo_asignacion === 'Familia' ? 'Asignación Previa' : item.tipo_asignacion}
                                                                            </Badge>
                                                                            {item.motivo && <div className="text-xs text-muted-foreground mt-1">{item.motivo}</div>}
                                                                        </TableCell>
                                                                        <TableCell>
                                                                            <Select
                                                                                value={item.juez_sugerido_id?.toString()}
                                                                                onValueChange={(val) => handleJudgeChange(originalIndex, val)}
                                                                            >
                                                                                <SelectTrigger className="w-[200px]">
                                                                                    <SelectValue placeholder="Seleccionar..." />
                                                                                </SelectTrigger>
                                                                                <SelectContent>
                                                                                    {jueces.map(j => (
                                                                                        <SelectItem key={j.id} value={j.id.toString()}>
                                                                                            {j.apellido}, {j.nombre}
                                                                                        </SelectItem>
                                                                                    ))}
                                                                                </SelectContent>
                                                                            </Select>
                                                                        </TableCell>
                                                                        <TableCell>
                                                                            <Select
                                                                                value={item.relator_sugerido_id?.toString() || "none"}
                                                                                onValueChange={(val) => handleRelatorChange(originalIndex, val)}
                                                                            >
                                                                                <SelectTrigger className="w-[200px]">
                                                                                    <SelectValue placeholder="Seleccionar..." />
                                                                                </SelectTrigger>
                                                                                <SelectContent>
                                                                                    <SelectItem value="none" className="text-muted-foreground">Sin asignar</SelectItem>
                                                                                    {relatores.map(r => (
                                                                                        <SelectItem key={r.id} value={r.id.toString()}>
                                                                                            {r.apellido}, {r.nombre}
                                                                                        </SelectItem>
                                                                                    ))}
                                                                                </SelectContent>
                                                                            </Select>
                                                                        </TableCell>
                                                                        <TableCell>
                                                                            <Button
                                                                                variant="ghost"
                                                                                size="icon"
                                                                                className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                                                                onClick={() => handleRemoveExpediente(item.expediente_id)}
                                                                                title="Quitar"
                                                                            >
                                                                                <X className="h-4 w-4" />
                                                                            </Button>
                                                                        </TableCell>
                                                                    </TableRow>
                                                                )
                                                            })}
                                                        </TableBody>
                                                    </Table>
                                                </div>
                                            </AccordionContent>
                                        </AccordionItem>
                                    ))}
                                </Accordion>
                            </div>
                        </CardContent>
                        <CardFooter className="justify-between">
                            <Button
                                variant="destructive"
                                onClick={handleDiscardDraft}
                            >
                                Descartar y Salir
                            </Button>
                            <div className="flex gap-2">
                                <Button onClick={() => handleConfirmSorteo(true)} disabled={isLoading}>
                                    <Check className="mr-2 h-4 w-4" />
                                    Confirmar y Sortear
                                </Button>
                            </div>
                        </CardFooter>
                    </Card>
                )
            }

            {/* STEP 3: RESULT */}
            {
                step === "result" && (
                    <div className="flex flex-col items-center justify-center py-12 text-center space-y-6">
                        <div className="rounded-full bg-green-100 p-6 dark:bg-green-900/30">
                            <Check className="h-12 w-12 text-green-600 dark:text-green-400" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="text-2xl font-bold tracking-tight">Sorteo Confirmado</h3>
                            <p className="text-muted-foreground max-w-md mx-auto">
                                Las asignaciones han sido registradas y los estados de los expedientes actualizados.
                            </p>
                        </div>
                        <div className="flex gap-4">
                            <Button variant="outline" onClick={() => {
                                setStep("selection");
                                setSelectedIds([]);
                                setProposal([]);
                                setHasDraft(false);
                                setDraftId(null);
                            }} size="lg">
                                Volver al Inicio
                            </Button>
                            <Button onClick={() => router.push("/dashboard/expedientes")}>
                                Ir a Expedientes
                            </Button>
                        </div>
                    </div>
                )
            }

            {/* MODAL CAMBIO DE ESTADO */}
            <Dialog open={isChangeStatusOpen} onOpenChange={setIsChangeStatusOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Cambiar Estado del Expediente</DialogTitle>
                        <DialogDescription>
                            Esta acción registrará un movimiento en el historial.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label>Expediente</Label>
                            <div className="font-medium">
                                {expedienteToChange?.numero}/{expedienteToChange?.anio}{expedienteToChange?.incidente ? `/${expedienteToChange?.incidente}` : ""}
                            </div>
                        </div>
                        <div className="grid gap-2">
                            <Label>Nuevo Estado</Label>
                            <Input value="Autos a Resolver" disabled />
                        </div>
                        <div className="grid gap-2">
                            <Label>Fecha del Cambio</Label>
                            <Input
                                type="datetime-local"
                                value={fechaCambio}
                                onChange={(e) => setFechaCambio(e.target.value)}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="motivo">Motivo / Observación</Label>
                            <Textarea
                                id="motivo"
                                value={motivoCambio}
                                onChange={(e) => setMotivoCambio(e.target.value)}
                                placeholder="Ej: Pase para sorteo"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsChangeStatusOpen(false)}>Cancelar</Button>
                        <Button onClick={handleConfirmStatusChange} disabled={isSavingStatus}>
                            {isSavingStatus && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Confirmar Cambio
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>



            {/* ADD EXPEDIENTE MODAL */}
            <Dialog open={isAddModalOpen} onOpenChange={handleCloseAddModal}>
                <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
                    <DialogHeader>
                        <DialogTitle>
                            {previewMode ? "Confirmar Asignación (Previsualización)" : "Agregar Expedientes al Sorteo"}
                        </DialogTitle>
                        <DialogDescription>
                            {previewMode
                                ? "Revise los Jueces asignados automáticamente para estos nuevos expedientes."
                                : "Seleccione los expedientes que desea agregar. Deben estar en estado 'Autos a Resolver'."}
                        </DialogDescription>

                        {/* Search Input (Only in Selection Step) */}
                        {!previewMode && (
                            <div className="relative mt-2">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Buscar por número o carátula..."
                                    className="pl-8"
                                    value={addSearchTerm}
                                    onChange={(e) => setAddSearchTerm(e.target.value)}
                                />
                            </div>
                        )}
                    </DialogHeader>

                    <div className="flex-1 overflow-auto border rounded-md p-2">
                        {/* PREVIEW TABLE */}
                        {previewMode ? (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Expediente</TableHead>
                                        <TableHead>Juez Asignado</TableHead>
                                        <TableHead>Tipo</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {previewItems.map((item) => (
                                        <TableRow key={item.expediente_id}>
                                            <TableCell>
                                                <div className="font-medium">
                                                    {item.expediente?.numero}/{item.expediente?.anio}{item.expediente?.incidente ? `/${item.expediente?.incidente}` : ""}
                                                </div>
                                                <div className="text-xs text-muted-foreground truncate max-w-[300px]">
                                                    {item.expediente?.caratula}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Select
                                                    value={item.juez_sugerido_id ? item.juez_sugerido_id.toString() : ""}
                                                    onValueChange={(val) => handlePreviewJudgeChange(item.expediente_id, val)}
                                                >
                                                    <SelectTrigger className="w-[200px] h-8">
                                                        <SelectValue placeholder="Seleccionar Juez" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {jueces.map((j) => (
                                                            <SelectItem key={j.id} value={j.id.toString()}>
                                                                {j.apellido}, {j.nombre}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline">
                                                    {item.tipo_asignacion === 'Equidad' ? 'Automático' : (item.tipo_asignacion === 'Familia' ? 'Asignación Previa' : item.tipo_asignacion)}
                                                </Badge>
                                                {item.tipo_asignacion === 'Familia' && (
                                                    <div className="text-xs text-muted-foreground mt-1">Por conexidad</div>
                                                )}
                                                {item.tipo_asignacion === 'Manual' && item.motivo !== 'Agregado Manualmente' && (
                                                    <div className="text-xs text-muted-foreground mt-1">Modificado</div>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            /* SELECTION TABLE */
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-[50px]"></TableHead>
                                        <TableHead>Número</TableHead>
                                        <TableHead>Carátula</TableHead>
                                        <TableHead>Estado</TableHead>
                                        <TableHead className="w-[50px]"></TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {expedientes
                                        .filter(e => {
                                            // Exclude those already in proposal
                                            const inProposal = proposal.some(p => p.expediente_id === e.id);

                                            // Allow BOTH "Resolver" AND "Ingresado" (to show them and allow change)
                                            const status = (e.EstadoActual?.nombre || "").toLowerCase();
                                            const isValidType = status.includes('resolver') || status.includes('ingresado');

                                            // SEARCH FILTER
                                            const term = addSearchTerm.toLowerCase();

                                            // Construct full identifier string for search
                                            const fullNumero = `${e.numero}/${e.anio}${e.incidente ? `/${e.incidente}` : ''}`;

                                            const matchesSearch = !term || (
                                                fullNumero.includes(term) ||
                                                e.caratula.toLowerCase().includes(term)
                                            );

                                            return !inProposal && isValidType && matchesSearch;
                                        })
                                        .map(exp => {
                                            const statusName = exp.EstadoActual?.nombre || "";
                                            const isIngresado = statusName.toLowerCase().includes('ingresado');

                                            return (
                                                <TableRow key={exp.id} className={isIngresado ? "bg-muted/30" : ""}>
                                                    <TableCell>
                                                        <input
                                                            type="checkbox"
                                                            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                                                            checked={addSelectionIds.includes(exp.id)}
                                                            onChange={() => toggleAddSelection(exp.id)}
                                                        />
                                                    </TableCell>
                                                    <TableCell>
                                                        {exp.numero}/{exp.anio}{exp.incidente ? `/${exp.incidente}` : ""}
                                                    </TableCell>
                                                    <TableCell className="truncate max-w-[200px]">{exp.caratula}</TableCell>
                                                    <TableCell>
                                                        <Badge className={getStatusColor(statusName)}>{statusName}</Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        {isIngresado && (
                                                            <Button
                                                                size="icon"
                                                                variant="ghost"
                                                                className="h-8 w-8 text-muted-foreground hover:text-primary"
                                                                title="Pasar a Autos a Resolver"
                                                                onClick={() => openChangeStatusModal(exp)}
                                                            >
                                                                <ArrowRight className="h-4 w-4" />
                                                            </Button>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            )
                                        })}
                                </TableBody>
                            </Table>
                        )}
                    </div>

                    <DialogFooter className="flex justify-between items-center sm:justify-between">
                        {/* Validation Summary (Only in Selection Mode) */}
                        {!previewMode && (
                            <div className="text-sm text-muted-foreground">
                                {(() => {
                                    const invalidCount = expedientes.filter(e =>
                                        addSelectionIds.includes(e.id) &&
                                        !((e.EstadoActual?.nombre || "").toLowerCase().includes('resolver'))
                                    ).length;

                                    if (invalidCount > 0) {
                                        return <span className="text-red-500 font-medium ml-2">⚠️ {invalidCount} expediente(s) deben cambiarse a "Autos a Resolver"</span>
                                    }
                                    return null;
                                })()}
                            </div>
                        )}
                        {previewMode && <div />} {/* Spacer */}

                        <div className="flex gap-2">
                            {previewMode ? (
                                <>
                                    <Button variant="outline" onClick={() => setPreviewMode(false)}>
                                        &larr; Volver
                                    </Button>
                                    <Button onClick={handleAddExpedientesToDraft} disabled={isLoading}>
                                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                        <Check className="mr-2 h-4 w-4" /> Confirmar e Incorporar
                                    </Button>
                                </>
                            ) : (
                                <>
                                    <Button variant="outline" onClick={handleCloseAddModal}>Cancelar</Button>
                                    <Button
                                        onClick={handleAddExpedientesToDraft}
                                        disabled={
                                            addSelectionIds.length === 0 ||
                                            isLoading ||
                                            expedientes.some(e => addSelectionIds.includes(e.id) && !((e.EstadoActual?.nombre || "").toLowerCase().includes('resolver')))
                                        }
                                    >
                                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                        Siguiente (Previsualizar)
                                    </Button>
                                </>
                            )}
                        </div>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

        </div>
    );
}
