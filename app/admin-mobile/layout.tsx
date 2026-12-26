import { MenuMobile } from "@/components/admin/MenuMobile";
import "./admin-mobile.css";

// Administration sur téléphone (maquettes de l'appli validées). Le middleware sert ces écrans aux
// adresses /admin… quand la page est ouverte sur un téléphone. Chaque écran contrôle le compte (garde.ts).
export default function AdminMobileLayout({ children }: { children: React.ReactNode }) {
  return <div className="adm-app"><MenuMobile />{children}</div>;
}
