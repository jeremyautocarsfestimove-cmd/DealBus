import { ContenuCgu } from "@/app/cgu/contenu";

export const metadata = { title: "CGU", robots: { index: false, follow: false } };

// Les CGU dans l'appli : même texte que sur le site.
export default function AppCgu() {
  return <main className="corps cgu-app"><ContenuCgu /></main>;
}
