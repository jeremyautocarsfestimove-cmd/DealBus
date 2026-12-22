import { Nav } from "@/components/Nav";
import { ContenuCgu } from "./contenu";

export const metadata = {
  title: "Conditions Générales d'Utilisation",
  description: "Les conditions générales d'utilisation de la plateforme DealBus, pour les clients et les transporteurs.",
  alternates: { canonical: "/cgu" },
};

export default function CguPage() {
  return (
    <>
      <Nav />
      <main className="max-w-3xl mx-auto px-7 py-14"><ContenuCgu /></main>
    </>
  );
}
