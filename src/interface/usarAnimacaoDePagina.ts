import { useLayoutEffect } from "react";
import { gsap } from "gsap";

export function usarAnimacaoDePagina(pagina: string, carregando: boolean) {
  useLayoutEffect(() => {
    const area = document.querySelector(".main-area");
    if (carregando || !area) return;
    const movimento = gsap.matchMedia();
    movimento.add("(prefers-reduced-motion: no-preference)", () => {
      const blocos = area.querySelectorAll(".page-heading, .stat-card, .panel, .filter-bar, .pet-card");
      gsap.from(Array.from(blocos).slice(0, 12), {
        y: 9, opacity: 0.4, duration: 0.32, stagger: 0.028,
        ease: "power2.out", clearProps: "opacity,transform"
      });
    });
    return () => movimento.revert();
  }, [pagina, carregando]);
}
