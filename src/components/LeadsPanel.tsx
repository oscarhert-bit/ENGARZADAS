import { MessageCircle, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Lead,
  deleteLead,
  fetchLeads,
  setLeadHandled,
} from '../lib/leadsApi';
import { formatWhatsappDisplay } from '../utils/formatters';

interface LeadsPanelProps {
  onPendingChange: (count: number) => void;
}

function buildContactUrl(lead: Lead): string {
  const first = lead.name.split(' ')[0];
  const topic =
    lead.interest === 'reposicion' && lead.productName
      ? `por «${lead.productName}»`
      : 'por las piezas nuevas';
  const text = `¡Hola ${first}! 💜 Te escribo de Engarzadas, porque nos pediste que te avisáramos ${topic}.`;
  return `https://wa.me/${lead.whatsapp}?text=${encodeURIComponent(text)}`;
}

export function LeadsPanel({ onPendingChange }: LeadsPanelProps) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [onlyPending, setOnlyPending] = useState(true);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await fetchLeads();
      setLeads(list);
      onPendingChange(list.filter((l) => !l.handled).length);
      setError('');
    } catch {
      setError('No pudimos cargar la lista. Revisa tu conexión e intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  }, [onPendingChange]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleHandled = async (lead: Lead) => {
    try {
      await setLeadHandled(lead.id, !lead.handled);
      await load();
    } catch {
      setError('No se pudo actualizar. Intenta de nuevo.');
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteLead(id);
      setConfirmId(null);
      await load();
    } catch {
      setError('No se pudo borrar. Intenta de nuevo.');
    }
  };

  const shown = onlyPending ? leads.filter((l) => !l.handled) : leads;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="font-display text-xl font-semibold text-[#593C68]">
            Interesadas
          </h3>
          <p className="text-xs text-[#79538C]">
            Personas que pidieron que les avisen de piezas nuevas o reposiciones.
          </p>
        </div>
        <div className="inline-flex rounded-full bg-[#F2EAF3] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setOnlyPending(true)}
            className={`px-3 py-1.5 rounded-full ${onlyPending ? 'bg-[#593C68] text-white' : 'text-[#593C68]'}`}
          >
            Por atender
          </button>
          <button
            type="button"
            onClick={() => setOnlyPending(false)}
            className={`px-3 py-1.5 rounded-full ${!onlyPending ? 'bg-[#593C68] text-white' : 'text-[#593C68]'}`}
          >
            Todas
          </button>
        </div>
      </div>

      {error && <p className="text-xs font-medium text-rose-700">{error}</p>}
      {loading && <p className="text-sm text-[#79538C]">Cargando…</p>}
      {!loading && shown.length === 0 && !error && (
        <p className="text-sm text-[#79538C] py-6 text-center">
          {onlyPending ? 'No hay nadie por atender 💜' : 'Todavía no hay interesadas.'}
        </p>
      )}

      {shown.map((lead) => (
        <div
          key={lead.id}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl border border-[#E8DDF0] bg-[#F2EAF3]/30"
        >
          <div className="min-w-0">
            <p className="font-semibold text-[#593C68] truncate">{lead.name}</p>
            <p className="text-xs text-[#593C68] tabular-nums">
              {formatWhatsappDisplay(lead.whatsapp)}
            </p>
            <p className="text-xs text-[#79538C]">
              {lead.interest === 'reposicion'
                ? `Espera: ${lead.productName ?? 'una pieza'}${lead.productSku ? ` (${lead.productSku})` : ''}`
                : 'Quiere enterarse de piezas nuevas'}
              {' · '}
              {new Date(lead.createdAt).toLocaleDateString('es-CL', {
                day: 'numeric',
                month: 'short',
              })}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <a
              href={buildContactUrl(lead)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white text-xs font-semibold"
            >
              <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Escribir</span>
            </a>
            <label className="inline-flex items-center gap-1.5 text-xs text-[#593C68] cursor-pointer">
              <input
                type="checkbox"
                checked={lead.handled}
                onChange={() => void toggleHandled(lead)}
                className="w-4 h-4 accent-[#593C68]"
              />
              <span>Atendida</span>
            </label>
            {confirmId === lead.id ? (
              <button
                type="button"
                onClick={() => void remove(lead.id)}
                className="px-3 py-1.5 rounded-full bg-rose-700 text-white text-xs font-semibold"
              >
                Confirmar borrar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmId(lead.id)}
                aria-label={`Borrar a ${lead.name}`}
                className="w-9 h-9 rounded-full bg-white border border-[#E8DDF0] text-[#79538C] hover:text-rose-700 flex items-center justify-center"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
