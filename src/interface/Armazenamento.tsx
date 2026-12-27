import {useEffect,useState} from "react";
import {Database,Images,RefreshCw} from "lucide-react";
import {requisitar} from "@/infraestrutura/gestao";
import "./armazenamento.css";

const numero = new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2});
const tamanho = (n:number) => n<1000000 ? numero.format(n/1000)+" KB" : numero.format(n/1000000)+" MB";
export function Armazenamento(){
  const [dados,mostrar]=useState<{uso:(number|null)[],instante:number}>();
  const [carregando,aguardar]=useState(true);
  async function atualizar(){
    aguardar(true);
    try {mostrar(await (await requisitar("/api/armazenamento")).json());}
    catch {mostrar(undefined);}
    finally {aguardar(false);}
  }
  useEffect(()=>{void atualizar()},[]);
  return <section className="panel gestao-painel espaco-ong">
    <div className="espaco-topo"><h2>Armazenamento</h2>
      <button className="outline-btn" disabled={carregando} onClick={atualizar}><RefreshCw size={15}/>{carregando?"Consultando…":"Atualizar uso"}</button>
    </div>
    {dados ? <>
      <div className="espaco-grade">{["Painel","Termos 01","Termos 02","Fotos dos animais"].map((nome,i)=>{
        const usado=dados.uso[i], fotos=i===3, limite=fotos?1000000000:500000000;
        const pct=usado==null?0:100*usado/limite;
        const Icone=fotos?Images:Database;
        return <article key={nome}>
          <small><Icone size={16}/>{fotos?"Supabase Storage":"Cloudflare D1"}</small>
          <div className="espaco-topo"><strong>{nome}</strong>{usado!=null && <b>{pct>0&&pct<0.01?"< 0,01":numero.format(pct)}%</b>}</div>
          {usado==null?<span>Consulta indisponível</span>:<>
            <progress aria-label={nome} max={limite} value={usado} style={{accentColor:pct>=90?"#ad392e":pct>=75?"#aa6400":"#13777a"}}/>
            <span>{tamanho(usado)} de {fotos?"1 GB":"500 MB"}</span>
            {pct>=75&&<strong>{pct>=100?"Limite atingido":pct>=90?"Uso elevado":"Atenção ao consumo"}</strong>}
          </>}
        </article>
      })}</div>
      <small>Consulta às {new Date(dados.instante).toLocaleTimeString("pt-BR",{timeZone:"America/Sao_Paulo"})} (Brasília). Ao ultrapassar 450 MB com o próximo termo, o painel passa ao segundo banco. As fotos são comparadas à franquia gratuita de 1 GB compartilhada pela organização.</small>
    </>:<p role="status">{carregando?"Consultando o espaço usado…":"Não foi possível consultar o uso. Tente atualizar."}</p>}
  </section>
}
