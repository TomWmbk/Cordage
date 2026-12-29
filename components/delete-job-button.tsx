'use client'

import { deleteJob } from '@/app/actions'
import { Trash2 } from 'lucide-react'

export function DeleteJobButton({ jobId, onError }: { jobId: number; onError: (message: string) => void }) {
    const handleDelete = async () => {
        if (!confirm('Supprimer cette pose ? Elle disparaît de l’historique, des stats et du solde du client. Si elle était faite, son cordage revient en stock.')) return
        onError('')
        try {
            const result = await deleteJob(jobId)
            if (!result.ok) onError(result.error)
        } catch {
            onError('Suppression impossible. Réessayez.')
        }
    }

    return (
        <button
            onClick={handleDelete}
            className="p-1 text-muted transition-colors hover:bg-red-500/10 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid"
            title="Supprimer"
            aria-label="Supprimer ce cordage"
        >
            <Trash2 className="w-3.5 h-3.5" />
        </button>
    )
}
