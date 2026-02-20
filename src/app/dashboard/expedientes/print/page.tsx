"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import { format } from "date-fns";
import { Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

function PrintListContent() {
    const searchParams = useSearchParams();
    const [expedientes, setExpedientes] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchAllFiltered = async () => {
            const params = {
                page: 1,
                limit: 1000, // Fetch all (or a very large number)
                search: searchParams.get('search') || "",
                estado_actual_id: searchParams.get('estado_actual_id'),
                instructor_id: searchParams.get('instructor_id'),
                relator_id: searchParams.get('relator_id'),
                fecha_desde: searchParams.get('fecha_desde'),
                fecha_hasta: searchParams.get('fecha_hasta'),
                orderBy: searchParams.get('orderBy')
            };

            // Clean undefined params
            Object.keys(params).forEach(key => (params as any)[key] === undefined && delete (params as any)[key]);

            try {
                const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/expedientes`, { params });
                if (response.data.expedientes) {
                    setExpedientes(response.data.expedientes);
                } else if (Array.isArray(response.data)) {
                    setExpedientes(response.data);
                }
            } catch (error) {
                console.error("Error fetching print list", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchAllFiltered();
    }, [searchParams]);

    const handlePrint = () => {
        window.print();
    };

    if (isLoading) {
        return <div className="flex justify-center p-10"><Loader2 className="animate-spin" /></div>;
    }

    return (
        <div className="p-8 max-w-[297mm] mx-auto bg-white min-h-screen text-black landscape:max-w-none">
            {/* Print Trigger */}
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
                        <h2 className="text-xl">Listado de Expedientes</h2>
                        <div className="text-sm mt-1 text-gray-600">
                            {searchParams.toString() ? "Filtros aplicados" : "Sin filtros"}
                        </div>
                    </div>
                    <div className="text-right">
                        <p className="text-sm">Impreso el: {format(new Date(), "dd/MM/yyyy HH:mm")}</p>
                        <p className="text-sm">Total registros: {expedientes.length}</p>
                    </div>
                </div>
            </div>

            {/* Table */}
            <table className="w-full text-sm text-left border-collapse">
                <thead>
                    <tr className="border-b-2 border-black">
                        <th className="py-2 px-1 w-[15%]">Número</th>
                        <th className="py-2 px-1 w-[35%]">Carátula</th>
                        <th className="py-2 px-1 w-[15%] text-center">Relator</th>
                        <th className="py-2 px-1 w-[10%] text-center">Estado</th>
                        <th className="py-2 px-1 w-[10%] text-center">Fecha Estado</th>
                        <th className="py-2 px-1 w-[15%] text-center border-l border-gray-300">Observaciones</th>
                    </tr>
                </thead>
                <tbody>
                    {expedientes.length === 0 && (
                        <tr>
                            <td colSpan={6} className="py-8 text-center italic text-gray-500">No se encontraron expedientes.</td>
                        </tr>
                    )}
                    {expedientes.map((exp, index) => (
                        <tr key={exp.id} className="border-b border-gray-200 break-inside-avoid">
                            <td className="py-2 px-1 font-semibold whitespace-nowrap align-top">
                                {exp.numero}/{exp.anio}{exp.incidente ? `/${exp.incidente}` : ""}
                            </td>
                            <td className="py-2 px-1 align-top text-xs">
                                {exp.caratula}
                            </td>
                            <td className="py-2 px-1 text-center text-xs align-top">
                                {exp.Relator?.apellido}, {exp.Relator?.nombre?.charAt(0)}.
                            </td>
                            <td className="py-2 px-1 text-center align-top text-xs">
                                {exp.EstadoActual?.nombre || "Ingresado"}
                            </td>
                            <td className="py-2 px-1 text-center whitespace-nowrap align-top text-xs">
                                {exp.fecha_estado ? format(new Date(exp.fecha_estado), "dd/MM/yyyy") : "-"}
                            </td>
                            <td className="py-2 px-1 border-l border-gray-300 align-top">
                                {/* Empty for manual observations */}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default function ExpedienteListPrintPage() {
    return (
        <Suspense fallback={<div>Cargando...</div>}>
            <PrintListContent />
        </Suspense>
    );
}
