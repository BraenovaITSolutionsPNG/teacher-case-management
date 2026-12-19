import { usePathname } from "next/navigation";
import Home from "@/views/Home";
import Login from "@/views/Login";
import CaseRegister from "@/views/CaseRegister";
import NewCase from "@/views/NewCase";
import CaseDetail from "@/views/CaseDetail";
import Guide from "@/views/Guide";
import Reports from "@/views/Reports";
import Admin from "@/views/Admin";
import Settings from "@/views/Settings";
import ComponentShowcase from "@/views/ComponentShowcase";
import NotFound from "@/views/NotFound";

function routeView(path: string) {
  if (path === "/") return <Home />;
  if (path === "/login") return <Login />;
  if (path === "/cases") return <CaseRegister />;
  if (path === "/cases/new") return <NewCase />;
  if (path.startsWith("/cases/")) return <CaseDetail />;
  if (path === "/guide") return <Guide />;
  if (path === "/reports") return <Reports />;
  if (path === "/admin") return <Admin />;
  if (path === "/settings") return <Settings />;
  if (path === "/showcase") return <ComponentShowcase />;
  return <NotFound />;
}

export default function App() {
  const path = usePathname();
  return routeView(path);
}
