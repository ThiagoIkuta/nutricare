import { useEffect, useState } from "react";
import { AlertTriangle, Check, Send, Trash2, X } from "lucide-react";

import { api, getApiErrorMessage } from "../lib/api";
import { REACTION_META, type MealLog, type MealLogComment, type MealLogDetail, type MealReaction } from "../meal-logs/types";

type Props = {
  logId: number;
  viewerId: string | undefined;
  viewerRole: "patient" | "nutritionist";
  onChanged: (log: MealLog) => void;
  onDeleted: (logId: number) => void;
  onClose: () => void;
};

const REACTION_BUTTONS: { value: MealReaction; icon: React.ReactNode; idle: string; active: string }[] = [
  {
    value: "approved",
    icon: <Check className="h-5 w-5" />,
    idle: "border-gray-200 text-green-600 hover:border-green-300 hover:bg-green-50",
    active: "border-green-500 bg-green-500 text-white",
  },
  {
    value: "warning",
    icon: <AlertTriangle className="h-5 w-5" />,
    idle: "border-gray-200 text-yellow-600 hover:border-yellow-300 hover:bg-yellow-50",
    active: "border-yellow-400 bg-yellow-400 text-white",
  },
  {
    value: "rejected",
    icon: <X className="h-5 w-5" />,
    idle: "border-gray-200 text-red-600 hover:border-red-300 hover:bg-red-50",
    active: "border-red-500 bg-red-500 text-white",
  },
];

export function ReactionBadge({ reaction }: { reaction: MealReaction | null }) {
  if (!reaction) {
    return (
      <span className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-medium text-gray-500">
        Aguardando avaliação
      </span>
    );
  }
  const meta = REACTION_META[reaction];
  const icon = reaction === "approved" ? <Check className="h-3 w-3" /> : reaction === "warning" ? <AlertTriangle className="h-3 w-3" /> : <X className="h-3 w-3" />;
  return (
    <span className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.className}`}>
      {icon}
      {meta.label}
    </span>
  );
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function MealLogDetailModal({ logId, viewerId, viewerRole, onChanged, onDeleted, onClose }: Props) {
  const [log, setLog] = useState<MealLogDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    api
      .get<MealLogDetail>(`/meal-logs/${logId}`)
      .then((res) => setLog(res.data))
      .catch((err) => setLoadError(getApiErrorMessage(err)));
  }, [logId]);

  function applyUpdate(updated: MealLog, comments?: MealLogComment[]) {
    setLog((prev) => (prev ? { ...prev, ...updated, comments: comments ?? prev.comments } : prev));
    onChanged(updated);
  }

  async function handleReaction(value: MealReaction) {
    if (!log) return;
    const next = log.reaction === value ? null : value; // clicar de novo remove a avaliação
    setBusy(true);
    setError(null);
    try {
      const res = await api.put<MealLog>(`/meal-logs/${log.id}/reaction`, { reaction: next });
      applyUpdate(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleComment(e: React.FormEvent) {
    e.preventDefault();
    if (!log || !comment.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<MealLogComment>(`/meal-logs/${log.id}/comments`, { content: comment.trim() });
      const comments = [...log.comments, res.data];
      applyUpdate({ ...log, comment_count: comments.length }, comments);
      setComment("");
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteComment(commentId: number) {
    if (!log) return;
    setError(null);
    try {
      await api.delete(`/meal-logs/${log.id}/comments/${commentId}`);
      const comments = log.comments.filter((c) => c.id !== commentId);
      applyUpdate({ ...log, comment_count: comments.length }, comments);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function handleDeleteLog() {
    if (!log) return;
    setBusy(true);
    setError(null);
    try {
      await api.delete(`/meal-logs/${log.id}`);
      onDeleted(log.id);
    } catch (err) {
      setError(getApiErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8" onClick={onClose}>
      <div className="w-full max-w-lg max-h-full overflow-y-auto rounded-2xl bg-white shadow-lg" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-gray-900">{log?.meal_type ?? "Refeição"}</h2>
            {log && <p className="text-xs text-gray-400">{formatDateTime(log.eaten_at)}</p>}
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition">
            <X className="h-5 w-5" />
          </button>
        </div>

        {loadError && <p className="px-5 py-6 text-sm text-red-600">{loadError}</p>}
        {!loadError && !log && <p className="px-5 py-6 text-sm text-gray-400">Carregando...</p>}

        {log && (
          <div className="space-y-4 px-5 py-4">
            {log.photo_url && (
              <a href={log.photo_url} target="_blank" rel="noreferrer">
                <img src={log.photo_url} alt={`Foto: ${log.meal_type}`} className="max-h-80 w-full rounded-xl object-cover" />
              </a>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <ReactionBadge reaction={log.reaction} />
              {log.kcal != null && <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-medium text-orange-600">{log.kcal} kcal</span>}
              {log.weight_g != null && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600">{log.weight_g} g</span>}
            </div>

            {log.notes && (
              <div className="rounded-xl bg-gray-50 px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">Observações do paciente</p>
                <p className="mt-0.5 whitespace-pre-wrap text-sm text-gray-700">{log.notes}</p>
              </div>
            )}

            {viewerRole === "nutritionist" && (
              <div>
                <p className="mb-2 text-xs font-semibold text-gray-500">Sua avaliação</p>
                <div className="flex gap-2">
                  {REACTION_BUTTONS.map((b) => (
                    <button
                      key={b.value}
                      onClick={() => handleReaction(b.value)}
                      disabled={busy}
                      title={REACTION_META[b.value].label}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition disabled:opacity-60 ${
                        log.reaction === b.value ? b.active : b.idle
                      }`}
                    >
                      {b.icon}
                      {REACTION_META[b.value].label}
                    </button>
                  ))}
                </div>
                {log.reaction && <p className="mt-1 text-[11px] text-gray-400">Clique de novo na avaliação marcada para removê-la.</p>}
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold text-gray-500">Comentários</p>
              <div className="space-y-2">
                {log.comments.length === 0 && (
                  <p className="text-xs text-gray-400">
                    {viewerRole === "nutritionist" ? "Deixe uma orientação ou um parabéns para o paciente." : "Ainda sem comentários do nutricionista."}
                  </p>
                )}
                {log.comments.map((c) => {
                  const mine = c.author_id === viewerId;
                  return (
                    <div key={c.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div className={`group max-w-[85%] rounded-2xl px-3 py-2 ${mine ? "bg-orange-500 text-white rounded-br-sm" : "bg-gray-100 text-gray-800 rounded-bl-sm"}`}>
                        {!mine && (
                          <p className="text-[11px] font-semibold text-orange-500">
                            {c.author_username ?? "Usuário"}
                            {c.author_role === "nutritionist" ? " · Nutricionista" : ""}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words text-sm">{c.content}</p>
                        <div className={`mt-0.5 flex items-center justify-end gap-2 text-[10px] ${mine ? "text-orange-100" : "text-gray-400"}`}>
                          {formatDateTime(c.created_at)}
                          {mine && (
                            <button onClick={() => handleDeleteComment(c.id)} title="Excluir comentário" className="hover:text-white">
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={handleComment} className="mt-3 flex gap-2">
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={viewerRole === "nutritionist" ? "Escreva uma orientação..." : "Responder ao nutricionista..."}
                  className="h-10 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-orange-400"
                />
                <button
                  type="submit"
                  disabled={busy || !comment.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white hover:bg-orange-600 disabled:opacity-50 transition"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>

            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>}

            {viewerRole === "patient" && (
              <div className="border-t border-gray-100 pt-3">
                {confirmDelete ? (
                  <div className="flex gap-2">
                    <button onClick={handleDeleteLog} disabled={busy} className="rounded-xl bg-red-500 px-3 py-2 text-xs font-semibold text-white hover:bg-red-600 disabled:opacity-60 transition">
                      Confirmar exclusão
                    </button>
                    <button onClick={() => setConfirmDelete(false)} className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-500 transition">
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button onClick={() => setConfirmDelete(true)} className="flex items-center gap-1.5 text-xs font-medium text-red-500 hover:text-red-600">
                    <Trash2 className="h-3.5 w-3.5" /> Excluir este registro
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
