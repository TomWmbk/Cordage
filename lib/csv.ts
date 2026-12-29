import { paymentForJob, type JobPayment } from './customer-balance.ts'
import { customerDisplayName, jobStringLabel } from './domain.ts'

type ExportJob = JobPayment & {
    id: number; sport: string; createdAt: Date | string; racketBrand: string; racketModel: string | null;
    tension: string; stringName: string | null; stringSource: string;
    crossStringName?: string | null; crossStringSource?: string | null;
    materialCost: number | null; cost: number; isDone: boolean;
}

export function csvCell(value: string | number | null): string {
    let text = String(value ?? '')
    if (/^[\s]*[=+@\-]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text
    return /[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

function amount(euros: number) {
    return euros.toFixed(2).replace('.', ',')
}

export function jobsCsv(customers: {firstName: string; lastName?: string | null; jobs: ExportJob[]}[]): string {
    const rows: (string | number | null)[][] = [['ID','Date','Client','Sport','Marque','Modèle','Tension (kg)','Cordage','Provenance','Prix (€)','Coût matière (€)','Reçu (€)','Reste dû (€)','Fait','Payé','Rendu']]
    for (const customer of customers) for (const job of customer.jobs) {
        const cost = job.materialCost ?? (job.stringSource === 'player' ? 0 : job.cost > 0 ? job.cost : null)
        const { receivedCents, dueCents } = paymentForJob(job)
        rows.push([job.id,new Date(job.createdAt).toISOString(),customerDisplayName(customer),job.sport,job.racketBrand,job.racketModel,job.tension,jobStringLabel(job),[job.stringSource, job.crossStringSource].filter(Boolean).map(source => source === 'player' ? 'Joueur' : 'Atelier').join(' / '),amount(job.price),cost === null ? null : amount(cost),amount(receivedCents / 100),amount(dueCents / 100),job.isDone ? 'Oui' : 'Non',job.isPaid ? 'Oui' : 'Non',job.isReturned ? 'Oui' : 'Non'])
    }
    return '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n')
}
