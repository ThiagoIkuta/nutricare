export type MealReaction = "approved" | "warning" | "rejected";

export type MealLog = {
  id: number;
  patient_id: string;
  patient_username: string | null;
  meal_type: string;
  eaten_at: string;
  photo_url: string | null;
  kcal: number | null;
  weight_g: number | null;
  notes: string | null;
  reaction: MealReaction | null;
  reacted_at: string | null;
  comment_count: number;
  created_at: string;
  updated_at: string;
};

export type MealLogComment = {
  id: number;
  meal_log_id: number;
  author_id: string;
  author_username: string | null;
  author_role: string | null;
  content: string;
  created_at: string;
};

export type MealLogDetail = MealLog & { comments: MealLogComment[] };

export const MEAL_LOG_TYPES = ["Café da manhã", "Lanche da manhã", "Almoço", "Lanche da tarde", "Jantar", "Ceia", "Outro"];

export const REACTION_META: Record<MealReaction, { label: string; short: string; className: string; dot: string }> = {
  approved: { label: "Aprovada", short: "Aprovada", className: "bg-green-50 text-green-700 border-green-200", dot: "bg-green-500" },
  warning: { label: "Atenção", short: "Atenção", className: "bg-yellow-50 text-yellow-700 border-yellow-200", dot: "bg-yellow-400" },
  rejected: { label: "Reprovada", short: "Reprovada", className: "bg-red-50 text-red-700 border-red-200", dot: "bg-red-500" },
};
