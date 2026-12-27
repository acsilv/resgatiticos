import { useEffect, type ReactNode } from "react";
import type { Animal } from "@/dominio/modelos";
import type { LucideIcon } from "lucide-react";
import { reduzirUrlFoto } from "@/infraestrutura/fotos";
import { fotoPrivada } from "@/infraestrutura/autenticacao";
import * as Raiz from "@radix-ui/react-dialog";
import { motion } from "motion/react";
import { Cat, Dog, PawPrint, Plus, ArrowUpRight, X } from "lucide-react";
import { useState } from "react";
export function FotoAnimal({
  pet,
  full = false,
}: {
  pet?: Animal;
  full?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [foto, definirFoto] = useState("");
  useEffect(() => {
    let ativo = true;
    setFailed(false);
    definirFoto("");
    if (pet?.image.startsWith("/api/fotos/"))
      void fotoPrivada(pet.image)
        .then((url) => {
          if (ativo) definirFoto(url);
        })
        .catch(() => {
          if (ativo) setFailed(true);
        });
    else definirFoto("");
    return () => {
      ativo = false;
    };
  }, [pet?.image]);
  if (!pet) return null;
  const imagem = pet.image?.trim() ?? "";
  const origem = imagem.startsWith("/api/fotos/")
    ? foto
    : full
      ? imagem
      : imagem ? reduzirUrlFoto(imagem) : "";
  if (!origem && imagem && !failed)
    return (
      <div className="pet-fallback" role="img" aria-label={`Carregando foto de ${pet.name}`}>
        …
      </div>
    );
  return failed || !origem ? (
    <div className={`pet-fallback pet-fallback-${pet.species === "Gato" ? "gato" : "cao"}`} role="img" aria-label={`${pet.species === "Gato" ? "Gato" : "Cão"} ${pet.name}, sem foto`}>
      {pet.species === "Gato" ? <Cat aria-hidden="true" /> : <Dog aria-hidden="true" />}
    </div>
  ) : (
    <img
      src={origem}
      alt={pet.name}
      loading={full ? "eager" : "lazy"}
      onError={() => setFailed(true)}
    />
  );
}
export function Indicador({
  icon: Icon,
  value,
  label,
  sub,
  tone,
}: {
  icon: LucideIcon;
  value: ReactNode;
  label: string;
  sub: string;
  tone: string;
}) {
  return (
    <div className="stat-card">
      <span className={`stat-icon ${tone}`}>
        <Icon size={21} />
      </span>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
        <small>{sub}</small>
      </div>
      <ArrowUpRight size={17} className="stat-arrow" />
    </div>
  );
}
export function TituloPainel({
  title,
  subtitle,
  action,
  onClick,
}: {
  title: string;
  subtitle: string;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <div className="panel-title">
      <div>
        <h3>{title}</h3>
        <p>{subtitle}</p>
      </div>
      {action && (
        <button onClick={onClick}>
          {action} <ArrowUpRight size={15} />
        </button>
      )}
    </div>
  );
}
export function CabecalhoPagina({
  title,
  description,
  action,
  onAction,
}: {
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="page-heading section-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action && (
        <button className="primary-btn" onClick={onAction}>
          <Plus size={18} />
          {action}
        </button>
      )}
    </div>
  );
}
export function ListaVazia({ text }: { text: string }) {
  return (
    <div className="empty">
      <PawPrint size={24} />
      <p>{text}</p>
    </div>
  );
}
export function Dialogo({
  children,
  onClose,
  className = "",
  titulo = "Detalhes do painel",
}: {
  children: ReactNode;
  onClose: () => void;
  className?: string;
  titulo?: string;
}) {
  return (
    <Raiz.Root
      open
      onOpenChange={(aberto) => {
        if (!aberto) onClose();
      }}
    >
      <Raiz.Portal>
        <Raiz.Overlay className="modal-backdrop" />
        <Raiz.Content asChild aria-describedby={undefined}>
          <motion.div
            className={`modal dialogo-acessivel ${className}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Raiz.Title className="somente-leitores">
              {titulo}
            </Raiz.Title>
            <Raiz.Close asChild>
              <button className="modal-close icon-btn" aria-label="Fechar">
                <X size={20} />
              </button>
            </Raiz.Close>
            {children}
          </motion.div>
        </Raiz.Content>
      </Raiz.Portal>
    </Raiz.Root>
  );
}
export function CabecalhoDialogo({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="modal-head">
      <span>
        <Icon size={23} />
      </span>
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}
export function Campo({
  name,
  label,
  type = "text",
  required = false,
  defaultValue = "",
  wide = false,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  defaultValue?: string | number;
  wide?: boolean;
}) {
  return (
    <label className={`field ${wide ? "wide" : ""}`}>
      {label}
      <input
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue}
        min={type === "number" ? 0 : undefined}
      />
    </label>
  );
}
export function Seletor({
  name,
  label,
  options,
  labels,
  defaultValue,
  wide = false,
}: {
  name: string;
  label: string;
  options: string[];
  labels?: string[];
  defaultValue?: string | number;
  wide?: boolean;
}) {
  return (
    <label className={`field ${wide ? "wide" : ""}`}>
      {label}
      <select name={name} defaultValue={defaultValue || options[0]}>
        {options.map((x, i) => (
          <option value={x} key={x}>
            {labels?.[i] || x}
          </option>
        ))}
      </select>
    </label>
  );
}
export function CampoTexto({
  name,
  label,
  required = false,
  defaultValue = "",
}: {
  name: string;
  label: string;
  required?: boolean;
  defaultValue?: string;
}) {
  return (
    <label className="field wide">
      {label}
      <textarea
        name={name}
        rows={3}
        required={required}
        defaultValue={defaultValue}
      />
    </label>
  );
}
export function Informacao({
  label,
  value,
}: {
  label: string;
  value?: ReactNode;
}) {
  return (
    <div className="info">
      <small>{label}</small>
      <strong>{value || "—"}</strong>
    </div>
  );
}
