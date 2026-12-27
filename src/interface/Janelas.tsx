import { Desempenho } from "./IndicadoresGestao";
import type { Painel } from "./usarPainel";
import { Perfil } from "./janelas/Perfil";
import { CadastroAnimal } from "./janelas/CadastroAnimal";
import { FichaAnimal } from "./janelas/FichaAnimal";
import { Candidatura } from "./janelas/Candidatura";
import { Avaliacao } from "./janelas/Avaliacao";
import { Pagamento } from "./janelas/Pagamento";
import { RegistroMensal } from "./janelas/RegistroMensal";
import { Historico } from "./janelas/Historico";
export function Janelas(painel: Painel) {
  switch (painel.modal?.type) {
    case "performance":
      return <Desempenho {...painel} />;
    case "profile":
      return <Perfil {...painel} />;
    case "petEdit":
    case "pet":
      return <CadastroAnimal {...painel} />;
    case "petDetail":
      return <FichaAnimal {...painel} />;
    case "application":
      return <Candidatura {...painel} />;
    case "screening":
      return <Avaliacao {...painel} />;
    case "fee":
      return <Pagamento {...painel} />;
    case "followup":
      return <RegistroMensal {...painel} />;
    case "history":
      return <Historico {...painel} />;
    default:
      return null;
  }
}
