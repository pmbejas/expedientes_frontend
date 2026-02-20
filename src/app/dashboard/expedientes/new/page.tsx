"use client";

import { ExpedienteForm } from "@/components/expedientes/ExpedienteForm";

export default function NewExpedientePage() {
    return (
        <div className="max-w-3xl mx-auto py-6 animate-in slide-in-from-bottom-5 duration-500">
            <ExpedienteForm />
        </div>
    );
}
