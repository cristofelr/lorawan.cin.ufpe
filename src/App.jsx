import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import cin from './assets/cin.png';
const API = import.meta.env.VITE_API_BASE || '/api'

function Nav(){
  return (
    <nav className="app-nav">
      <div className="brand">LoRaWAN Platform</div>
      <a href="https://portal.cin.ufpe.br/" target="_blank" rel="noreferrer">Portal CIN-UFPE</a>
      <a href="#inicio">Início</a>
      <a href="#dados">Dados do banco</a>
      <a href="#downloads">Downloads</a>
      <a href="#links">Links importantes</a>
      <a href="/api/docs" style={{ marginLeft: 'auto' }}>API Docs</a>
    </nav>
  )
}

function Hero(){
  return (
    <section id="inicio" className="section">
  <img 
        src={cin} 
        alt="CIn-UFPE" 
        style={{ maxHeight: 80, marginBottom: 20 }} 
      />
      <h1>Seja Bem-vindo</h1>
      <p style={{ margin: '0 0 16px', color: '#444', lineHeight: 1.6 }}>
        Seja Bem-vindo à página de suporte para pesquisa em <b>LoRa</b> e <b>LoRaWAN</b>.
        A proposta nasce da união de pesquisadores coordenados pelo <b>Prof. Dr. Renato Mariz</b>,
        <b> Prof. Dr. Paulo</b> e o <b>Aluno de Doutorado Cristofe Rocha</b>. Pontos de partida para <b>LPWAN</b>.
      </p>
      <div className="cardgrid">
        <a className="cardlink" href="#dados">
          <h3 style={{ margin: '0 0 6px' }}>Dados do banco</h3>
          <p style={{ margin: 0, color: '#555' }}>Tabela com filtros, exportação CSV e análise rápida.</p>
        </a>
        <a className="cardlink" href="#downloads">
          <h3 style={{ margin: '0 0 6px' }}>Baixar DataSet</h3>
          <p style={{ margin: 0, color: '#555' }}>Acesse os arquivos disponibilizados.</p>
        </a>
      </div>
    </section>
  )
}

function AnaliseRapida(){
  const [stats, setStats] = useState({ by_type: {}, top_devaddr: [] })
  useEffect(() => {
    (async () => {
      try{
        const r = await axios.get(`${API}/stats`)
        setStats(r.data || { by_type: {}, top_devaddr: [] })
      }catch(_e){}
    })()
  }, [])
  const total = Object.values(stats.by_type || {}).reduce((a,b)=>a+Number(b||0),0)
  const tipos = Object.entries(stats.by_type || {})
  return (
    <div style={{ marginBottom: 12 }}>
      <div className="cardgrid">
        <div className="cardlink">
          <h3 style={{ margin:'0 0 6px' }}>Resumo</h3>
          <div style={{ color:'#555' }}>
            Total de mensagens: <b>{total || stats.total || 0}</b><br/>
            Tipos: {tipos.length ? tipos.map(([k,v])=>`${k}=${v}`).join(' · ') : '—'}
          </div>
        </div>
        <div className="cardlink">
          <h3 style={{ margin:'0 0 6px' }}>Top DevAddr</h3>
          <div style={{ color:'#555', maxHeight: 120, overflowY:'auto' }}>
            {stats.top_devaddr && stats.top_devaddr.length ? (
              <ol style={{ margin:0, paddingLeft:20 }}>
                {stats.top_devaddr.slice(0,5).map((t,i)=>(
                  <li key={i}>
                    <code>{t.devaddr}</code> — {t.n} msgs (avg RSSI {Math.round(t.rssi_avg||0)}, avg SNR {Number(t.snr_avg||0).toFixed(1)})
                  </li>
                ))}
              </ol>
            ) : '—'}
          </div>
        </div>
      </div>
    </div>
  )
}

function TabelaBanco(){
  const [rows, setRows]   = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage]   = useState(1)
  const [limit, setLimit] = useState(25)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const [q, setQ] = useState({ devaddr:'', deveui:'', mtype:'', sf:'' })
  const [auto, setAuto] = useState(false)
  const timerRef = useRef(null)

  const offset = useMemo(()=> (page-1)*limit, [page,limit])
  const pages  = Math.max(1, Math.ceil(total/limit))

  async function fetchData(){
    setLoading(true); setErr('')
    try{
      const r = await axios.get(`${API}/search`, {
        params:{
          q_devaddr: q.devaddr || undefined,
          q_deveui: q.deveui || undefined,
          mtype: q.mtype || undefined,
          sf: q.sf || undefined,
          limit, offset
        }
      })
      setRows(r.data.items || [])
      setTotal(Number(r.data.total || 0))
    }catch(e){
      console.error(e); setErr('Falha ao carregar dados')
    }finally{
      setLoading(false)
    }
  }

  useEffect(()=>{ fetchData() }, [limit, offset])
  useEffect(()=>{
    if(!auto){
      if(timerRef.current) clearInterval(timerRef.current)
      return
    }
    timerRef.current = setInterval(fetchData, 5000)
    return ()=>{ if(timerRef.current) clearInterval(timerRef.current) }
  }, [auto, limit, offset, q])

  function applyFilters(){ setPage(1); fetchData() }

  function exportCSV(){
    if(!rows.length){ alert('Nada pra exportar.'); return }
    const headers=[
      'm_type','devaddr','dev_eui','f_cnt',
      'rssi','snr','spreading_factor','gateway_id',
      'channel','frm_payload','time'
    ]
    const esc = v => `"${String(v ?? '').replace(/"/g,'""')}"`
    const csv=[headers.join(','), ...rows.map(r=>headers.map(h=>esc(r[h])).join(','))].join('\n')
    const url = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8;'}))
    const a=document.createElement('a'); a.href=url; a.download=`lorawan_${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.csv`
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url)
  }

  return (
    <section id="dados" className="section">
      <h2>Dados do banco</h2>

      <AnaliseRapida/>

      <div className="controls">
        <input placeholder="devaddr" value={q.devaddr} onChange={e=>setQ({...q, devaddr:e.target.value})}/>
        <input placeholder="DevEUI"  value={q.deveui}  onChange={e=>setQ({...q, deveui:e.target.value})}/>
        <select value={q.mtype} onChange={e=>setQ({...q, mtype:e.target.value})}>
          <option value="">(tipo)</option>
          <option>JoinRequest</option>
          <option>UnconfirmedDataUp</option>
          <option>ConfirmedDataUp</option>
          <option>JoinAccept</option>
        </select>
        <select value={q.sf} onChange={e=>setQ({...q, sf:e.target.value})}>
          <option value="">SF</option>
          {[7,8,9,10,11,12].map(v=> <option key={v} value={v}>{v}</option>)}
        </select>
        <button className="btn" onClick={applyFilters} type="button">Buscar</button>
        <label style={{ display:'flex', alignItems:'center', gap:6 }}>
          <input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)}/> auto (5s)
        </label>
        <span style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap:8 }}>
          <select value={limit} onChange={e=>{ setLimit(parseInt(e.target.value)||25); setPage(1) }}>
            {[10,25,50,100].map(n=> <option key={n} value={n}>{n}/página</option>)}
          </select>
          <button className="btn" onClick={exportCSV} type="button">Exportar CSV</button>
        </span>
      </div>

      {err && <div style={{ color:'crimson', marginBottom:8 }}>{err}</div>}

      <div className="tablewrap">
        <table className="table">
          <thead>
            <tr>
              <th>m_type</th>
              <th>devaddr</th>
              <th>DevEUI</th>
              <th>f_cnt</th>
              <th>rssi</th>
              <th>snr</th>
              <th>sf</th>
              <th>gateway</th>
              <th>channel</th>
              <th>frm_payload</th>
              <th>time</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={11}>Carregando…</td></tr>
            ) : rows.length ? rows.map((r,i)=>(
              <tr key={r.id ?? `row-${i}`}>
                <td>{r.m_type || ''}</td>
                <td>{r.devaddr || ''}</td>
                <td>{r.dev_eui || ''}</td>
                <td>{r.f_cnt ?? ''}</td>
                <td>{r.rssi ?? ''}</td>
                <td>{r.snr ?? ''}</td>
                <td>{r.spreading_factor ?? ''}</td>
                <td>{r.gateway_id ?? ''}</td>
                <td>{r.channel ?? ''}</td>
                <td className="cell-payload" title={r.frm_payload || ''}>
                  {r.frm_payload || ''}
                </td>
                <td>{r.time || ''}</td>
              </tr>
            )) : (
              <tr><td colSpan={11}>Sem dados</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="pager">
        <button className="btn" disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}>◀ Anterior</button>
        <span>Página {page} de {pages} — {total} registros</span>
        <button className="btn" disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>Próxima ▶</button>
        <button className="btn" onClick={fetchData} style={{ marginLeft:'auto' }}>Atualizar</button>
      </div>
    </section>
  )
}

function Downloads(){
  return (
    <section id="downloads" className="section">
      <h2>Downloads</h2>
      <p>Abra a pasta e baixe o que precisar:</p>
      <p><a className="btn" href="/downloads/" target="_blank" rel="noreferrer">Abrir pasta de downloads</a></p>
    </section>
  )
}

function LinksImportantes(){
  return (
    <section id="links" className="section">
      <h2>Links importantes</h2>
      <ul style={{ lineHeight: 1.9 }}>
        <li><a href="https://github.com/cristofelr" target="_blank" rel="noreferrer">GitHub — cristofelr</a></li>
        <li><a href="https://learn.semtech.com/" target="_blank" rel="noreferrer">Semtech Learn</a></li>
        <li><a href="https://portal.cin.ufpe.br/" target="_blank" rel="noreferrer">Portal CIN-UFPE</a></li>
        <li><a href="https://lora-alliance.org/" target="_blank" rel="noreferrer">LoRa Alliance</a></li>
        <li><a href="https://www.semtech.com/" target="_blank" rel="noreferrer">Semtech</a></li>
      </ul>
    </section>
  )
}

function Footer(){
  return (
    <footer className="app-footer">
      <div>📬 Contato dos pesquisadores:</div>
      <div>Renato Mariz de Moraes — <a href="mailto:renatomdm@cin.ufpe.br">renatomdm@cin.ufpe.br</a></div>
      <div>Cristofe Coelho Lopes da Rocha — <a href="mailto: cclr@cin.ufpe.br">cclr@cin.ufpe.br</a> | <a href="https://wa.me/5582988092476" target="_blank" rel="noreferrer">WhatsApp</a></div>
      <div>Paulo Filipe Candido Barbosa — <a href="mailto:pfcb@cin.ufpe.br">pfcb@cin.ufpe.br</a></div>
      <div style={{ marginTop: 8, fontSize: 12 }}>© {new Date().getFullYear()} Pesquisa de Doutorado / CIN-UFPE</div>
    </footer>
  )
}

export default function App(){
  return (
    <>
      <Nav/>
      <Hero/>
      <TabelaBanco/>
      <Downloads/>
      <LinksImportantes/>
      <Footer/>
    </>
  )
}

