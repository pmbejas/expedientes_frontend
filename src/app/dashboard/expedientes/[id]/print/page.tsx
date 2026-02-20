"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import axios from "axios";
import { format } from "date-fns";
import { Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ExpedientePrintPage() {
    const { id } = useParams();
    const [expediente, setExpediente] = useState<any>(null);
    const [circulacion, setCirculacion] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [expRes, circRes] = await Promise.all([
                    axios.get(`${process.env.NEXT_PUBLIC_API_URL}/expedientes/${id}`),
                    axios.get(`${process.env.NEXT_PUBLIC_API_URL}/circulacion/historial/${id}`)
                ]);

                // Sort circulation desc
                const sortedCirc = circRes.data.sort((a: any, b: any) =>
                    new Date(b.fecha_ingreso).getTime() - new Date(a.fecha_ingreso).getTime()
                );

                setExpediente(expRes.data);
                setCirculacion(sortedCirc);
            } catch (error) {
                console.error("Error fetching print data", error);
            } finally {
                setIsLoading(false);
            }
        };

        if (id) fetchData();
    }, [id]);

    const handlePrint = () => {
        window.print();
    };

    if (isLoading) {
        return <div className="flex justify-center p-10"><Loader2 className="animate-spin" /></div>;
    }

    if (!expediente) return <div>Expediente no encontrado</div>;

    // Filter movements logic (reused)
    const movements = expediente.Movimientos || expediente.movimientos || [];
    const sortedMovements = [...movements].sort((a: any, b: any) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

    const statesMap = sortedMovements.filter((m: any) => !m.detalle?.startsWith("Asignación de Juez") && !m.detalle?.startsWith("Asignación de Relator"));
    const judgesMap = sortedMovements.filter((m: any) => m.detalle?.startsWith("Asignación de Juez"));
    const relatoresMap = sortedMovements.filter((m: any) => m.detalle?.startsWith("Asignación de Relator"));

    return (
        <div className="p-8 max-w-[210mm] mx-auto bg-white min-h-screen text-black">
            {/* Print Trigger (Hidden in Print) */}
            <div className="print:hidden mb-6 flex justify-end">
                <Button onClick={handlePrint} className="gap-2">
                    <Printer className="h-4 w-4" /> Imprimir
                </Button>
            </div>

            {/* Header */}
            <div className="border-b-2 border-black pb-4 mb-6">
                <div className="flex justify-between items-end">
                    <div>
                        <h1 className="text-2xl font-bold uppercase">Poder Judicial</h1>
                        <h2 className="text-xl">Ficha de Expediente</h2>
                    </div>
                    <div className="text-right">
                        <p className="text-sm">Impreso el: {format(new Date(), "dd/MM/yyyy HH:mm")}</p>
                    </div>
                </div>
            </div>

            {/* Details */}
            <div className="mb-8 grid grid-cols-2 gap-x-8 gap-y-4 text-sm">
                <div className="col-span-2">
                    <span className="font-bold block">Carátula:</span>
                    <span className="text-lg uppercase">{expediente.caratula}</span>
                </div>
                <div>
                    <span className="font-bold block">Número:</span>
                    <span>{expediente.numero}/{expediente.anio} {expediente.incidente ? `(${expediente.incidente})` : ""}</span>
                </div>
                <div>
                    <span className="font-bold block">Juzgado de Origen:</span>
                    <span>{expediente.Juzgado?.nombre || "-"}</span>
                </div>
                <div>
                    <span className="font-bold block">Delito:</span>
                    <span>{expediente.Delito?.nombre || "-"}</span>
                </div>
                <div>
                    <span className="font-bold block">Instructor:</span>
                    <span>{expediente.Instructor?.apellido}, {expediente.Instructor?.nombre}</span>
                </div>
                <div>
                    <span className="font-bold block">Estado Actual:</span>
                    <span>{expediente.EstadoActual?.nombre || expediente.estado}</span>
                </div>
            </div>

            {/* Assignments Summary Table */}
            <div className="mb-8">
                <h3 className="font-bold border-b border-black mb-2 uppercase text-sm">Asignaciones Actuales</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="border p-2 rounded border-black/20">
                        <span className="block font-bold text-xs text-gray-500">JUEZ</span>
                        <p className="text-lg">{expediente.Juez?.apellido} {expediente.Juez?.nombre}</p>
                    </div>
                    <div className="border p-2 rounded border-black/20">
                        <span className="block font-bold text-xs text-gray-500">RELATOR</span>
                        <p className="text-lg">{expediente.Relator?.apellido} {expediente.Relator?.nombre}</p>
                    </div>
                </div>
            </div>

            {/* History Sections */}
            <div className="space-y-6">
                <div>
                    <h3 className="font-bold border-b border-black mb-2 uppercase text-sm">Historial de Estados</h3>
                    <table className="w-full text-sm text-left">
                        <thead>
                            <tr className="border-b border-gray-300">
                                <th className="py-1">Fecha</th>
                                <th className="py-1">Estado / Detalle</th>
                                <th className="py-1">Usuario</th>
                            </tr>
                        </thead>
                        <tbody>
                            {statesMap.length === 0 && <tr><td colSpan={3} className="py-2 italic text-gray-500">Sin registros</td></tr>}
                            {statesMap.map((m: any) => (
                                <tr key={m.id} className="border-b border-gray-100">
                                    <td className="py-1 align-top w-32">{format(new Date(m.fecha), "dd/MM/yyyy HH:mm")}</td>
                                    <td className="py-1 align-top">
                                        <span className="font-semibold block">{m.EstadoNuevo?.nombre || m.estado}</span>
                                        <span className="text-xs text-gray-600">{m.detalle}</span>
                                    </td>
                                    <td className="py-1 align-top">{m.Usuario?.nombre || "Sistema"}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div>
                    <h3 className="font-bold border-b border-black mb-2 uppercase text-sm">Historial de Jueces</h3>
                    <table className="w-full text-sm text-left">
                        <thead>
                            <tr className="border-b border-gray-300">
                                <th className="py-1">Fecha</th>
                                <th className="py-1">Detalle</th>
                                <th className="py-1">Usuario</th>
                            </tr>
                        </thead>
                        <tbody>
                            {judgesMap.length === 0 && <tr><td colSpan={3} className="py-2 italic text-gray-500">Sin registros</td></tr>}
                            {judgesMap.map((m: any) => (
                                <tr key={m.id} className="border-b border-gray-100">
                                    <td className="py-1 align-top w-32">{format(new Date(m.fecha), "dd/MM/yyyy HH:mm")}</td>
                                    <td className="py-1 align-top">{m.detalle}</td>
                                    <td className="py-1 align-top">{m.Usuario?.nombre || "Sistema"}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div>
                    <h3 className="font-bold border-b border-black mb-2 uppercase text-sm">Historial de Relatores</h3>
                    <table className="w-full text-sm text-left">
                        <thead>
                            <tr className="border-b border-gray-300">
                                <th className="py-1">Fecha</th>
                                <th className="py-1">Detalle</th>
                                <th className="py-1">Usuario</th>
                            </tr>
                        </thead>
                        <tbody>
                            {relatoresMap.length === 0 && <tr><td colSpan={3} className="py-2 italic text-gray-500">Sin registros</td></tr>}
                            {relatoresMap.map((m: any) => (
                                <tr key={m.id} className="border-b border-gray-100">
                                    <td className="py-1 align-top w-32">{format(new Date(m.fecha), "dd/MM/yyyy HH:mm")}</td>
                                    <td className="py-1 align-top">{m.detalle}</td>
                                    <td className="py-1 align-top">{m.Usuario?.nombre || "Sistema"}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Circulation History */}
                <div className="break-before-page">
                    <h3 className="font-bold border-b border-black mb-2 uppercase text-sm mt-4">Historial de Circulación</h3>
                    <table className="w-full text-sm text-left">
                        <thead>
                            <tr className="border-b border-gray-300">
                                <th className="py-1">Vocalía / Lugar</th>
                                <th className="py-1">Ingreso</th>
                                <th className="py-1">Egreso</th>
                                <th className="py-1">Movimientos Int.</th>
                            </tr>
                        </thead>
                        <tbody>
                            {circulacion.length === 0 && <tr><td colSpan={4} className="py-2 italic text-gray-500">Sin registros</td></tr>}
                            {circulacion.map((c: any) => (
                                <tr key={c.id} className="border-b border-gray-100">
                                    <td className="py-1 align-top">
                                        {c.Vocalia ? `Vocalía ${c.Vocalia.apellido}` : 'Mesa de Entradas'}
                                        {c.UsuarioIngreso && <div className="text-xs text-gray-500">Recibió: {c.UsuarioIngreso.nombre}</div>}
                                    </td>
                                    <td className="py-1 align-top">{format(new Date(c.fecha_ingreso), "dd/MM/yyyy")}</td>
                                    <td className="py-1 align-top">
                                        {c.fecha_egreso ? format(new Date(c.fecha_egreso), "dd/MM/yyyy") : <span className="font-bold">ACTUAL</span>}
                                    </td>
                                    <td className="py-1 align-top text-xs">
                                        {c.MovimientosInternos?.map((mi: any) => (
                                            <div key={mi.id} className="mb-1">
                                                <span className="font-semibold">{format(new Date(mi.fecha), "dd/MM/yyyy")}:</span> {mi.detalle}
                                            </div>
                                        ))}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

            </div>
        </div>
    );
}
