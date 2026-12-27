import { createRoot } from "react-dom/client";
import { lazy, Suspense } from "react";
import { MotionConfig } from "motion/react";
import { sessaoAtual } from "./infraestrutura/autenticacao";
import "./tailwind.css";
import "./style.css";
import "./entrada.css";
import "./responsivo.css";
import "./identidade.css";
const Aplicativo = lazy(() => import("./interface/Aplicativo").then(({ Aplicativo }) => ({ default: Aplicativo })));
const Entrada = lazy(() => import("./interface/Entrada").then(({ Entrada }) => ({ default: Entrada })));

const tela = import.meta.env.MODE === "nuvem" && !sessaoAtual()
    ? <Entrada />
    : <Aplicativo />;

createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <Suspense fallback={<main role="status" className="fixed inset-0 grid place-items-center bg-[#fbfaf6]"><img src="/logo-resgatiticos.png" alt="Abrindo Resgatiticos" width="56" height="56" /></main>}>
      {tela}
    </Suspense>
  </MotionConfig>,
);
