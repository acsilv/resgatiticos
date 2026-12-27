import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, HeartHandshake, LockKeyhole, Mail, PawPrint, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import { entrar } from "@/infraestrutura/autenticacao";

function mensagemDeErro(erro: unknown) {
  const mensagem = erro instanceof Error ? erro.message : "Não foi possível concluir o acesso.";
  if (/invalid login credentials/i.test(mensagem)) return "E-mail ou senha incorretos. Confira os dados e tente novamente.";
  if (/email not confirmed/i.test(mensagem)) return "Este acesso precisa ser preparado pela coordenação.";
  if (/rate limit/i.test(mensagem)) return "Muitas tentativas em pouco tempo. Aguarde um instante e tente novamente.";
  return mensagem;
}

export function Entrada() {
  const [modo, definirModo] = useState<"email" | "entrar" | "ativar">("email");
  const [primeiroAcesso, marcarPrimeiroAcesso] = useState(false);
  const [email, definirEmail] = useState("");
  const [senha, definirSenha] = useState("");
  const [confirmacao, definirConfirmacao] = useState("");
  const [codigo, definirCodigo] = useState("");
  const [mostrarSenha, definirVisibilidade] = useState(false);
  const [mensagem, avisar] = useState("");
  const [erro, definirErro] = useState(false);
  const [ocupado, ocupar] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    ocupar(true);
    avisar("");
    definirErro(false);
    try {
      if (modo === "email") {
        const resposta = await fetch(`/api/primeiro-acesso?email=${encodeURIComponent(email.trim())}`, { cache: "no-store" });
        if (!resposta.ok) throw new Error("Não foi possível verificar o acesso. Tente novamente.");
        const estado = await resposta.json() as { autorizado: boolean; primeiroAcesso: boolean };
        if (!estado.autorizado) throw new Error("Este e-mail não pertence à equipe.");
        marcarPrimeiroAcesso(estado.primeiroAcesso);
        definirModo(estado.primeiroAcesso ? "ativar" : "entrar");
      } else if (modo === "entrar") {
        await entrar(email.trim(), senha);
        window.location.reload();
      } else if (modo === "ativar") {
        if (senha !== confirmacao) throw new Error("As senhas não coincidem.");
        const resposta = await fetch("/api/primeiro-acesso", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), codigo, senha }) });
        if (!resposta.ok) throw new Error((await resposta.json().catch(() => ({}))).erro ?? "Não foi possível ativar o acesso.");
        await entrar(email.trim(), senha);
        window.location.reload();
      }
    } catch (falha) {
      definirErro(true);
      avisar(mensagemDeErro(falha));
    } finally {
      ocupar(false);
    }
  }

  function mudarModo() {
    definirModo(modo === "entrar" && primeiroAcesso ? "ativar" : "entrar");
    definirSenha("");
    definirVisibilidade(false);
    avisar("");
    definirErro(false);
  }

  return (
    <main className="tela-entrada">
      <div className="entrada-layout">
        <section className="entrada-apresentacao" aria-label="Sobre o Resgatiticos">
          <div className="entrada-marca">
            <img src="/logo-resgatiticos.png" width="48" height="48" alt="" />
            <span>Resgatiticos</span>
          </div>
          <div className="entrada-apresentacao-centro">
            <div className="entrada-ilustracao" aria-hidden="true">
              <div className="entrada-ilustracao-anel"><PawPrint size={78} strokeWidth={1.35} /></div>
              <span className="entrada-ilustracao-coracao"><HeartHandshake size={28} strokeWidth={1.7} /></span>
            </div>
            <span className="entrada-sobretitulo">PAINEL DA EQUIPE</span>
            <h1>Cada adoção, acompanhada de perto.</h1>
            <p>Animais, triagens e acompanhamentos organizados em um só lugar para a equipe da ONG.</p>
          </div>
        </section>

        <section className="entrada-acesso" aria-label="Acesso da equipe">
          <div className="entrada-marca-movel">
            <img src="/logo-resgatiticos.png" width="42" height="42" alt="" />
            <span>Resgatiticos</span>
          </div>
          <motion.div className="entrada-conteudo" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: "easeOut" }}>
            <h2>{modo === "email" ? "Que bom ter você aqui!" : modo === "entrar" ? "Entre no painel" : "Ative seu acesso"}</h2>
            <p className="entrada-descricao">{modo === "email" ? "Informe o e-mail cadastrado pela coordenação para continuar." : modo === "entrar" ? "Digite a senha da sua conta para continuar o trabalho de adoção." : "Informe o código entregue pela coordenação e escolha sua senha."}</p>

            <form className="entrada-formulario" onSubmit={enviar}>
              <>
              <label htmlFor="entrada-email">E-mail</label>
              <div className="entrada-campo">
                <Mail size={19} aria-hidden="true" />
                <input id="entrada-email" name="email" type="email" value={email} onChange={(evento) => { definirEmail(evento.target.value); if (modo !== "email") definirModo("email"); }} placeholder="voce@example.org" autoComplete="email" required autoFocus />
              </div>
              </>

              {modo === "ativar" && <><label htmlFor="entrada-codigo">Código de ativação</label><div className="entrada-campo"><ShieldCheck size={19} aria-hidden="true" /><input id="entrada-codigo" value={codigo} onChange={(evento) => definirCodigo(evento.target.value.toUpperCase())} placeholder="XXXX-XXXX-XXXX-XXXX" autoComplete="one-time-code" maxLength={19} required /></div></>}

              {(modo === "entrar" || modo === "ativar") && <><label htmlFor="entrada-senha">{modo === "ativar" ? "Nova senha" : "Senha"}</label>
              <div className="entrada-campo entrada-campo-senha">
                <LockKeyhole size={19} aria-hidden="true" />
                <input id="entrada-senha" name="senha" type={mostrarSenha ? "text" : "password"} value={senha} onChange={(evento) => definirSenha(evento.target.value)} placeholder={modo === "entrar" ? "Sua senha" : "Mínimo de 8 caracteres"} minLength={modo === "ativar" ? 8 : 6} maxLength={72} autoComplete={modo === "entrar" ? "current-password" : "new-password"} required />
                <button type="button" className="entrada-ver-senha" aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"} aria-pressed={mostrarSenha} onClick={() => definirVisibilidade(!mostrarSenha)}>
                  {mostrarSenha ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>{modo === "ativar" && <><label htmlFor="entrada-confirmacao">Confirme a senha</label><div className="entrada-campo entrada-campo-senha"><LockKeyhole size={19} aria-hidden="true" /><input id="entrada-confirmacao" type="password" value={confirmacao} onChange={(evento) => definirConfirmacao(evento.target.value)} minLength={8} maxLength={72} autoComplete="new-password" required /></div></>}</>}

              {mensagem && <p className={`entrada-mensagem ${erro ? "entrada-erro" : "entrada-sucesso"}`} role={erro ? "alert" : "status"}>{mensagem}</p>}

              <button className="entrada-enviar" type="submit" disabled={ocupado}>
                <span>{ocupado ? "Aguarde…" : modo === "email" ? "Continuar" : modo === "entrar" ? "Entrar no painel" : "Ativar e entrar"}</span>
                {!ocupado && <ArrowRight size={19} aria-hidden="true" />}
              </button>
            </form>

            {primeiroAcesso && (modo === "entrar" || modo === "ativar") && <div className="entrada-alternar"><span>{modo === "entrar" ? "Ainda não criou sua senha?" : "Já definiu sua senha?"}</span><button type="button" onClick={mudarModo}>{modo === "entrar" ? "Usar código" : "Fazer login"}</button></div>}
          </motion.div>
        </section>
      </div>
    </main>
  );
}
