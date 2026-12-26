import { redirect } from "next/navigation";

// Le dossier détaillé n'existe que sur téléphone ; sur ordinateur, tout est dans la liste des litiges.
export default function DossierLitige() {
  redirect("/admin/litiges");
}
