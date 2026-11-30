import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

import { api, getApiErrorMessage } from "../lib/api";
import { toLocalInputValue } from "../meal-logs/period";
import { MEAL_LOG_TYPES, type MealLog } from "../meal-logs/types";

const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/** Sugere o tipo de refeição pelo horário atual. */
function guessMealType(d: Date): string {
  const h = d.getHours();
  if (h < 10) return "Café da manhã";
  if (h < 12) return "Lanche da manhã";
  if (h < 15) return "Almoço";
  if (h < 18) return "Lanche da tarde";
  if (h < 21) return "Jantar";
  return "Ceia";
}

const inputClass =
  "w-full h-10 px-3 rounded-xl border border-gray-300 bg-white text-sm outline-none focus:ring-2 focus:ring-orange-400";

export default function MealLogForm({ onCreated, onClose }: { onCreated: (log: MealLog) => void; onClose: () => void }) {
  const now = new Date();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [mealType, setMealType] = useState(guessMealType(now));
  const [eatenAt, setEatenAt] = useState(toLocalInputValue(now));
  const [kcal, setKcal] = useState("");
  const [weight, setWeight] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Libera a URL da prévia anterior quando ela é trocada ou o modal fecha.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    e.target.value = "";
    if (!selected) return;
    if (!ALLOWED_TYPES.includes(selected.type)) {
      setError("Apenas imagens (JPEG, PNG, WEBP ou GIF) são permitidas.");
      return;
    }
    if (selected.size > MAX_PHOTO_SIZE) {
      setError("A foto excede o limite de 5MB.");
      return;
    }
    setError(null);
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Escolha a foto da refeição.");
      return;
    }
    if (!eatenAt) {
      setError("Informe quando a refeição foi feita.");
      return;
    }
    const form = new FormData();
    form.append("file", file);
    form.append("meal_type", mealType);
    form.append("eaten_at", new Date(eatenAt).toISOString());
    if (kcal.trim()) form.append("kcal", kcal.trim());
    if (weight.trim()) form.append("weight_g", weight.trim());
    if (notes.trim()) form.append("notes", notes.trim());

    setSubmitting(true);
    setError(null);
    try {
      // Same reason as Messages.tsx: clear the instance's JSON Content-Type so
      // axios sends real multipart instead of serializing the FormData.
      const res = await api.post<MealLog>("/meal-logs", form, {
        headers: { "Content-Type": undefined as unknown as string },
      });
      onCreated(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl bg-white shadow-lg"
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-gray-100 bg-white px-5 py-4">
          <h2 className="text-sm font-semibold text-gray-900">Enviar foto da refeição</h2>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 transition">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <input ref={fileInputRef} type="file" accept={ALLOWED_TYPES.join(",")} onChange={handleFile} className="hidden" />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-48 w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 hover:border-orange-300 transition"
          >
            {preview ? (
              <img src={preview} alt="Prévia da refeição" className="h-full w-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-2 text-sm text-gray-400">
                <Camera className="h-8 w-8" />
                Toque para escolher ou tirar a foto
              </span>
            )}
          </button>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Refeição *</label>
              <select value={mealType} onChange={(e) => setMealType(e.target.value)} className={inputClass}>
                {MEAL_LOG_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Quando *</label>
              <input type="datetime-local" value={eatenAt} onChange={(e) => setEatenAt(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Calorias (kcal)</label>
              <input type="number" min={0} step="any" value={kcal} onChange={(e) => setKcal(e.target.value)} className={inputClass} placeholder="opcional" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Peso (g)</label>
              <input type="number" min={0} step="any" value={weight} onChange={(e) => setWeight(e.target.value)} className={inputClass} placeholder="opcional" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Observações</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder='Ex.: "Não tinha maçã, troquei por pera."'
              className="w-full px-3 py-2 rounded-xl border border-gray-300 bg-white text-sm outline-none focus:ring-2 focus:ring-orange-400"
            />
          </div>

          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-orange-500 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60 transition"
          >
            {submitting ? "Enviando..." : "Enviar para o nutricionista"}
          </button>
        </div>
      </form>
    </div>
  );
}
