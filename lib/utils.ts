import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

// React vide un <form action> après chaque envoi : en cas d'erreur, la saisie serait perdue.
export function onFormSubmit(handler: (formData: FormData, form: HTMLFormElement) => Promise<void>) {
    return (event: { preventDefault: () => void; currentTarget: HTMLFormElement }) => {
        event.preventDefault()
        void handler(new FormData(event.currentTarget), event.currentTarget)
    }
}
