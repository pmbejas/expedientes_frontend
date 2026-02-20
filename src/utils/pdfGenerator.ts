import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export const generateExpedientePDF = (expediente: any, movementsByType: any, circulacionHistory: any[], inhibiciones: any[] = []) => {
    try {
        const doc = new jsPDF();

        // Title
        doc.setFontSize(18);
        doc.text("Detalle de Expediente", 14, 20);

        doc.setFontSize(12);
        doc.text(`Fecha Impresión: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 140, 20);

        let currentY = 30;

        // Basic Info Table
        autoTable(doc, {
            startY: currentY,
            head: [['Campo', 'Valor']],
            body: [
                ['Número', `${expediente.numero}/${expediente.anio} ${expediente.incidente ? `/ ${expediente.incidente}` : ''}`],
                ['Carátula', expediente.caratula],
                ['Estado Actual', expediente.EstadoActual?.nombre || "-"]
            ],
            theme: 'grid',
            headStyles: { fillColor: [41, 128, 185] },
            columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } }
        });

        currentY = (doc as any).lastAutoTable.finalY + 10;

        // Assigned Officials
        doc.setFontSize(14);
        doc.text("Asignaciones", 14, currentY);
        currentY += 6;

        doc.setFontSize(11);
        doc.setFont("helvetica", "bold");
        doc.text("Instructor:", 14, currentY);
        doc.setFont("helvetica", "normal");
        doc.text(expediente.Instructor ? expediente.Instructor.nombre : "-", 50, currentY);
        currentY += 6;

        doc.setFont("helvetica", "bold");
        doc.text("Juez Vocalia:", 14, currentY);
        doc.setFont("helvetica", "normal");
        doc.text(expediente.Juez ? `${expediente.Juez.nombre} ${expediente.Juez.apellido || ""}` : "-", 50, currentY);
        currentY += 6;

        doc.setFont("helvetica", "bold");
        doc.text("Relator:", 14, currentY);
        doc.setFont("helvetica", "normal");
        doc.text(expediente.Relator ? `${expediente.Relator.nombre} ${expediente.Relator.apellido || ""}` : "-", 50, currentY);
        currentY += 12;

        // --- INHIBICIONES (NEW) ---
        if (inhibiciones && inhibiciones.length > 0) {
            doc.setFont("helvetica", "bold"); doc.text("Inhibiciones y Recusaciones", 14, currentY);
            currentY += 4;
            const tableData = inhibiciones.map((inh: any) => [
                inh.Juez ? `${inh.Juez.apellido}, ${inh.Juez.nombre}` : '-',
                inh.motivo || '-',
                format(new Date(inh.fecha_inhibicion), "dd/MM/yyyy"),
                inh.Usuario ? inh.Usuario.nombre : '-'
            ]);

            autoTable(doc, {
                startY: currentY,
                head: [['Juez', 'Motivo', 'Fecha', 'Registrado Por']],
                body: tableData,
                theme: 'grid',
                styles: { fontSize: 8, cellPadding: 2 },
                headStyles: { fillColor: [220, 53, 69] }, // Red for Alert
                margin: { left: 14, right: 14 }
            });
            currentY = (doc as any).lastAutoTable.finalY + 8;
        }

        // --- MOVEMENTS BY TYPE ---
        // 1. Estados
        if (movementsByType.estados && movementsByType.estados.length > 0) {
            doc.setFont("helvetica", "bold"); doc.text("Historial de Cambios de Estado", 14, currentY);
            currentY += 4;
            const tableData = movementsByType.estados.map((m: any) => [
                format(new Date(m.fecha), "dd/MM/yyyy HH:mm"),
                m.Usuario?.username || "Sistema",
                m.EstadoNuevo?.nombre || "-",
                m.detalle || "-"
            ]);
            autoTable(doc, {
                startY: currentY,
                head: [['Fecha', 'Usuario', 'Estado', 'Detalle']],
                body: tableData,
                theme: 'grid',
                styles: { fontSize: 8, cellPadding: 2 },
                headStyles: { fillColor: [70, 70, 70] },
                margin: { left: 14, right: 14 }
            });
            currentY = (doc as any).lastAutoTable.finalY + 8;
        }

        // 2. Jueces
        if (movementsByType.jueces && movementsByType.jueces.length > 0) {
            doc.setFont("helvetica", "bold"); doc.text("Historial de Asignaciones de Jueces", 14, currentY);
            currentY += 4;
            const tableData = movementsByType.jueces.map((m: any) => [
                format(new Date(m.fecha), "dd/MM/yyyy HH:mm"),
                m.Usuario?.username || "Sistema",
                m.detalle || "-"
            ]);
            autoTable(doc, {
                startY: currentY,
                head: [['Fecha', 'Usuario', 'Detalle']],
                body: tableData,
                theme: 'grid',
                styles: { fontSize: 8, cellPadding: 2 },
                headStyles: { fillColor: [50, 50, 50] },
                margin: { left: 14, right: 14 }
            });
            currentY = (doc as any).lastAutoTable.finalY + 8;
        }

        // 3. Relatores
        if (movementsByType.relatores && movementsByType.relatores.length > 0) {
            doc.setFont("helvetica", "bold"); doc.text("Historial de Asignaciones de Relatores", 14, currentY);
            currentY += 4;
            const tableData = movementsByType.relatores.map((m: any) => [
                format(new Date(m.fecha), "dd/MM/yyyy HH:mm"),
                m.Usuario?.username || "Sistema",
                m.detalle || "-"
            ]);
            autoTable(doc, {
                startY: currentY,
                head: [['Fecha', 'Usuario', 'Detalle']],
                body: tableData,
                theme: 'grid',
                styles: { fontSize: 8, cellPadding: 2 },
                headStyles: { fillColor: [50, 50, 50] },
                margin: { left: 14, right: 14 }
            });
            currentY = (doc as any).lastAutoTable.finalY + 8;
        }

        if (circulacionHistory && circulacionHistory.length > 0) {
            doc.setFont("helvetica", "bold"); doc.text("Historial de Circulación", 14, currentY);
            currentY += 4;
            const circBody = circulacionHistory.map((item: any) => {
                const safePdfDate = (d: any) => { if (!d) return "-"; try { const date = new Date(d); return isNaN(date.getTime()) ? "-" : format(date, "dd/MM/yyyy"); } catch { return "-"; } };
                if (item.type === 'REINGRESO') {
                    return ["Secretaría Penal", safePdfDate(item.fecha), "-", item.data?.detalle || "-"];
                }
                const c = item.data || item;
                const internalMoves = c.MovimientosInternos?.map((m: any) => { try { const d = new Date(m.fecha); const dStr = !isNaN(d.getTime()) ? format(d, "dd/MM") : "-"; return `• ${dStr}: ${m.detalle}`; } catch { return `• -: ${m.detalle}`; } }).join("\n") || "-";
                const vocaliaName = c.Vocalia?.apellido ? `${c.Vocalia.apellido}, ${c.Vocalia.nombre}` : (c.Vocalia?.nombre || 'Mesa de Entradas');
                return [vocaliaName, safePdfDate(c.fecha_ingreso), c.fecha_egreso ? safePdfDate(c.fecha_egreso) : 'En Posesión', internalMoves];
            });
            autoTable(doc, {
                startY: currentY,
                head: [['Vocalía / Lugar', 'Ingreso', 'Egreso', 'Movimientos Internos']],
                body: circBody,
                theme: 'grid',
                styles: { fontSize: 9, cellPadding: 2, valign: 'middle', overflow: 'linebreak' },
                headStyles: { fillColor: [50, 50, 50], halign: 'center', valign: 'middle' },
                columnStyles: { 0: { cellWidth: 50 }, 1: { cellWidth: 25, halign: 'center' }, 2: { cellWidth: 25, halign: 'center' }, 3: { cellWidth: 'auto' } },
                margin: { left: 14, right: 14 }
            });
        }

        doc.save(`Expediente_${expediente.numero}_${expediente.anio}.pdf`);
        return true;
    } catch (e) {
        console.error(e);
        throw new Error("Error generating PDF");
    }
};
