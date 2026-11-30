from pydantic import BaseModel

VALID_REACTIONS = {"approved", "warning", "rejected"}


class MealLogUpdate(BaseModel):
    meal_type: str | None = None
    eaten_at: str | None = None
    kcal: float | None = None
    weight_g: float | None = None
    notes: str | None = None


class MealLogReactionRequest(BaseModel):
    # None remove a avaliação.
    reaction: str | None = None


class MealLogCommentCreate(BaseModel):
    content: str


class MealLogCommentResponse(BaseModel):
    id: int
    meal_log_id: int
    author_id: str
    author_username: str | None = None
    author_role: str | None = None
    content: str
    created_at: str


class MealLogResponse(BaseModel):
    id: int
    patient_id: str
    patient_username: str | None = None
    meal_type: str
    eaten_at: str
    photo_url: str | None = None
    kcal: float | None = None
    weight_g: float | None = None
    notes: str | None = None
    reaction: str | None = None
    reacted_at: str | None = None
    comment_count: int = 0
    created_at: str
    updated_at: str


class MealLogDetailResponse(MealLogResponse):
    comments: list[MealLogCommentResponse] = []
