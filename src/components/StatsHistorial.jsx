import React, { useState, useMemo } from 'react';
import {
  Search, X, Users, Award, History, ChevronDown, ChevronUp,
  Calendar
} from 'lucide-react';

export default function StatsHistorial({ ventas }) {
  const [subVista, setSubVista] = useState('clientes'); // 'clientes' | 'piezas' | 'listado'
  const [filtroPeriodo, setFiltroPeriodo] = useState('todo'); // 'todo' | 'mes' | '30d' | 'liquidadas' | 'actual'
  const [busqueda, setBusqueda] = useState('');
  const [ordenPiezas, setOrdenPiezas] = useState('unidades'); // 'unidades' | 'monto'
  const [clienteExpandido, setClienteExpandido] = useState(null);
  const [ahoraMs] = useState(() => Date.now());

  // Solo ventas efectivamente cobradas (incluye las ya liquidadas y las del período actual)
  const ventasCobradas = useMemo(() => {
    const ahora = new Date(ahoraMs);
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
    const hace30Dias = new Date(ahoraMs - 30 * 24 * 60 * 60 * 1000);
    const term = busqueda.trim().toLowerCase();

    return ventas
      .filter((v) => v.cobrado)
      .filter((v) => {
        if (filtroPeriodo === 'liquidadas') return !!v.liquidado;
        if (filtroPeriodo === 'actual') return !v.liquidado;
        if (filtroPeriodo === 'mes') return new Date(v.created_at) >= inicioMes;
        if (filtroPeriodo === '30d') return new Date(v.created_at) >= hace30Dias;
        return true;
      })
      .filter((v) => {
        if (!term) return true;
        const cliente = (v.cliente || '').toLowerCase();
        const titulo = (v.piezas?.titulo || '').toLowerCase();
        const codigo = (v.piezas?.codigo || '').toLowerCase();
        const vendedor = (v.vendedor || '').toLowerCase();
        return (
          cliente.includes(term) ||
          titulo.includes(term) ||
          codigo.includes(term) ||
          vendedor.includes(term)
        );
      });
  }, [ventas, filtroPeriodo, busqueda, ahoraMs]);

  const resumenGeneral = useMemo(() => {
    let totalFacturado = 0;
    let totalUnidades = 0;
    ventasCobradas.forEach((v) => {
      totalFacturado += parseFloat(v.precio_cobrado || 0);
      totalUnidades += parseInt(v.cantidad, 10) || 1;
    });
    return {
      totalFacturado,
      totalVentas: ventasCobradas.length,
      totalUnidades,
    };
  }, [ventasCobradas]);

  // Agrupado por cliente (normalizando espacios y mayúsculas)
  const ventasPorCliente = useMemo(() => {
    const mapa = new Map();
    ventasCobradas.forEach((v) => {
      const nombreLimpio = (v.cliente || 'Sin Nombre').trim();
      const key = nombreLimpio.toLowerCase() || 'sin nombre';
      const monto = parseFloat(v.precio_cobrado || 0);
      const cant = parseInt(v.cantidad, 10) || 1;
      const fecha = v.created_at ? new Date(v.created_at) : null;

      if (!mapa.has(key)) {
        mapa.set(key, {
          key,
          nombre: nombreLimpio || 'Sin Nombre',
          totalMonto: 0,
          totalUnidades: 0,
          cantidadCompras: 0,
          ultimaCompra: fecha,
          compras: [],
        });
      }
      const entry = mapa.get(key);
      entry.totalMonto += monto;
      entry.totalUnidades += cant;
      entry.cantidadCompras += 1;
      if (fecha && (!entry.ultimaCompra || fecha > entry.ultimaCompra)) {
        entry.ultimaCompra = fecha;
      }
      entry.compras.push(v);
    });

    return Array.from(mapa.values()).sort((a, b) => b.totalMonto - a.totalMonto);
  }, [ventasCobradas]);

  // Ranking de piezas más vendidas
  const rankingPiezas = useMemo(() => {
    const mapa = new Map();
    ventasCobradas.forEach((v) => {
      const key = v.pieza_id || v.piezas?.id || `sin-ref-${v.piezas?.titulo || 'desconocida'}`;
      const monto = parseFloat(v.precio_cobrado || 0);
      const cant = parseInt(v.cantidad, 10) || 1;

      if (!mapa.has(key)) {
        mapa.set(key, {
          key,
          codigo: v.piezas?.codigo || '—',
          titulo: v.piezas?.titulo || 'Pieza eliminada del catálogo',
          totalUnidades: 0,
          totalMonto: 0,
          cantidadVentas: 0,
        });
      }
      const entry = mapa.get(key);
      entry.totalUnidades += cant;
      entry.totalMonto += monto;
      entry.cantidadVentas += 1;
    });

    return Array.from(mapa.values()).sort((a, b) => {
      if (ordenPiezas === 'monto') return b.totalMonto - a.totalMonto;
      if (b.totalUnidades !== a.totalUnidades) return b.totalUnidades - a.totalUnidades;
      return b.totalMonto - a.totalMonto;
    });
  }, [ventasCobradas, ordenPiezas]);

  const maxValorBarra = useMemo(() => {
    if (rankingPiezas.length === 0) return 1;
    return Math.max(
      1,
      ...rankingPiezas.map((p) => (ordenPiezas === 'monto' ? p.totalMonto : p.totalUnidades))
    );
  }, [rankingPiezas, ordenPiezas]);

  const formatearFecha = (iso) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
    });
  };

  return (
    <div className="space-y-4">
      {/* FILTROS DE PERÍODO */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'todo', label: 'Todo' },
          { id: 'mes', label: 'Este mes' },
          { id: '30d', label: 'Últ. 30 días' },
          { id: 'actual', label: 'En caja' },
          { id: 'liquidadas', label: 'Liquidadas' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFiltroPeriodo(f.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
              filtroPeriodo === f.id
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* BUSCADOR */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
        <input
          type="text"
          placeholder="Buscar por cliente, pieza o código..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="w-full bg-slate-900 border border-slate-800 rounded-2xl pl-10 pr-10 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
        />
        {busqueda && (
          <button
            type="button"
            onClick={() => setBusqueda('')}
            className="absolute right-3.5 top-3.5 text-slate-400 hover:text-white"
            aria-label="Limpiar búsqueda"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* RESUMEN GLOBAL DEL FILTRO */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-slate-900 border border-slate-800 p-3 rounded-2xl">
          <span className="text-xs text-slate-400 block">Facturado</span>
          <p className="text-base font-extrabold text-emerald-400 font-mono mt-0.5 truncate">
            ${Math.round(resumenGeneral.totalFacturado).toLocaleString()}
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-3 rounded-2xl">
          <span className="text-xs text-slate-400 block">Ventas</span>
          <p className="text-base font-extrabold text-white font-mono mt-0.5">
            {resumenGeneral.totalVentas}
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-3 rounded-2xl">
          <span className="text-xs text-slate-400 block">Unidades</span>
          <p className="text-base font-extrabold text-amber-400 font-mono mt-0.5">
            {resumenGeneral.totalUnidades} u.
          </p>
        </div>
      </div>

      {/* SELECTOR DE SUB-VISTA */}
      <div className="grid grid-cols-3 gap-1.5 bg-slate-900 p-1.5 rounded-2xl border border-slate-800">
        <button
          type="button"
          onClick={() => setSubVista('clientes')}
          className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            subVista === 'clientes'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Clientes</span>
        </button>
        <button
          type="button"
          onClick={() => setSubVista('piezas')}
          className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            subVista === 'piezas'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Piezas Top</span>
        </button>
        <button
          type="button"
          onClick={() => setSubVista('listado')}
          className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            subVista === 'listado'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Historial</span>
        </button>
      </div>

      {/* CONTENIDO SEGÚN SUB-VISTA */}
      {ventasCobradas.length === 0 ? (
        <div className="text-center py-10 text-slate-400 text-sm bg-slate-900 border border-slate-800 rounded-2xl">
          No se encontraron ventas cobradas con este filtro.
        </div>
      ) : (
        <>
          {/* 1. VENTAS POR CLIENTE */}
          {subVista === 'clientes' && (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-400">
                {ventasPorCliente.length} cliente(s) — tocá uno para ver sus compras
              </p>
              {ventasPorCliente.map((cl, idx) => {
                const abierto = clienteExpandido === cl.key;
                return (
                  <div
                    key={cl.key}
                    className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => setClienteExpandido(abierto ? null : cl.key)}
                      className="w-full p-3.5 flex items-center justify-between text-left hover:bg-slate-800/40 transition"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-slate-500">#{idx + 1}</span>
                          <span className="text-sm font-bold text-white truncate">{cl.nombre}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
                          <span>{cl.cantidadCompras} {cl.cantidadCompras === 1 ? 'compra' : 'compras'}</span>
                          <span>•</span>
                          <span>{cl.totalUnidades} u.</span>
                          {cl.ultimaCompra && (
                            <>
                              <span>•</span>
                              <span>Últ.: {formatearFecha(cl.ultimaCompra)}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="font-mono font-extrabold text-emerald-400 text-base">
                          ${Math.round(cl.totalMonto).toLocaleString()}
                        </span>
                        {abierto ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {abierto && (
                      <div className="border-t border-slate-800 bg-slate-950/60 p-3 space-y-2">
                        {cl.compras.map((v) => (
                          <div
                            key={v.id}
                            className="flex items-center justify-between text-xs bg-slate-900/90 border border-slate-800/80 rounded-xl p-2.5"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="font-semibold text-slate-100 truncate">
                                {v.piezas?.titulo || 'Pieza'} ({v.cantidad || 1} u.)
                              </div>
                              <div className="text-slate-400 mt-0.5 flex flex-wrap gap-1.5 items-center">
                                <span>{formatearFecha(v.created_at)}</span>
                                <span>•</span>
                                <span>Vendió: {v.vendedor}</span>
                                <span>•</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                                    v.liquidado
                                      ? 'bg-slate-800 text-slate-300'
                                      : 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                  }`}
                                >
                                  {v.liquidado ? 'Liquidada' : 'En caja'}
                                </span>
                              </div>
                            </div>
                            <span className="font-mono font-bold text-emerald-400 text-sm flex-shrink-0">
                              ${Number(v.precio_cobrado || 0).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 2. PIEZAS MÁS VENDIDAS */}
          {subVista === 'piezas' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  {rankingPiezas.length} diseño(s) vendido(s)
                </span>
                <div className="flex gap-1 bg-slate-900 border border-slate-800 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setOrdenPiezas('unidades')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                      ordenPiezas === 'unidades'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Por Unidades
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrdenPiezas('monto')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                      ordenPiezas === 'monto'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Por Monto $
                  </button>
                </div>
              </div>

              {rankingPiezas.map((p, idx) => {
                const valorActual = ordenPiezas === 'monto' ? p.totalMonto : p.totalUnidades;
                const porcentaje = Math.max(6, Math.round((valorActual / maxValorBarra) * 100));

                return (
                  <div
                    key={p.key}
                    className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl space-y-2 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-mono font-extrabold px-2 py-0.5 rounded-md ${
                              idx === 0
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : idx === 1
                                  ? 'bg-slate-700/60 text-slate-200 border border-slate-600'
                                  : idx === 2
                                    ? 'bg-orange-950 text-orange-300 border border-orange-800'
                                    : 'bg-slate-950 text-slate-400 border border-slate-800'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <span className="font-mono text-xs font-bold text-emerald-400">
                            {p.codigo}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-white mt-1 truncate">
                          {p.titulo}
                        </h4>
                      </div>

                      <div className="text-right flex-shrink-0">
                        <span className="font-mono font-extrabold text-emerald-400 text-base block">
                          ${Math.round(p.totalMonto).toLocaleString()}
                        </span>
                        <span className="text-xs font-mono font-bold text-amber-300">
                          {p.totalUnidades} u. ({p.cantidadVentas} {p.cantidadVentas === 1 ? 'venta' : 'ventas'})
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all"
                        style={{ width: `${porcentaje}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 3. HISTORIAL CRONOLÓGICO COMPLETO */}
          {subVista === 'listado' && (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                Mostrando {ventasCobradas.length} venta(s) cobrada(s) (más recientes primero)
              </p>
              {ventasCobradas.map((v) => (
                <div
                  key={v.id}
                  className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-amber-300">
                        {v.cliente || 'Sin Nombre'}
                      </span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-md font-semibold ${
                          v.liquidado
                            ? 'bg-slate-800 text-slate-300'
                            : 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        }`}
                      >
                        {v.liquidado ? 'Liquidada' : 'En caja'}
                      </span>
                    </div>
                    <div className="text-sm text-slate-100 font-medium">
                      {v.piezas?.titulo || 'Pieza'}{' '}
                      <span className="font-mono text-emerald-400 font-bold">
                        ({v.cantidad || 1} u.)
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs text-slate-400">
                      <span>{formatearFecha(v.created_at)}</span>
                      <span>•</span>
                      <span>Vendió: {v.vendedor}</span>
                      <span>•</span>
                      <span>Fabricó: {v.fabricante || 'NiVa'}</span>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="font-mono font-extrabold text-emerald-400 text-base">
                      ${Number(v.precio_cobrado || 0).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
