"""One-off setup script: creates the private Storage bucket used for meal
photos (diário de refeições). Run once per Supabase project (safe to re-run;
skips if the bucket already exists).

Usage:
    cd backend
    python scripts/create_meal_photos_bucket.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from dotenv import load_dotenv

load_dotenv()

from app.core.supabase import supabase_admin  # noqa: E402
from app.services.image_utils import ALLOWED_IMAGE_TYPES  # noqa: E402
from app.services.meal_log_service import MAX_MEAL_PHOTO_SIZE, MEAL_PHOTOS_BUCKET  # noqa: E402


def main() -> None:
    existing = {b.name for b in supabase_admin.storage.list_buckets()}
    if MEAL_PHOTOS_BUCKET in existing:
        print(f"Bucket '{MEAL_PHOTOS_BUCKET}' já existe, nada a fazer.")
        return

    supabase_admin.storage.create_bucket(
        MEAL_PHOTOS_BUCKET,
        options={
            "public": False,  # served via signed URLs, see meal_log_service.py
            "allowed_mime_types": sorted(ALLOWED_IMAGE_TYPES),
            "file_size_limit": f"{MAX_MEAL_PHOTO_SIZE // (1024 * 1024)}MB",
        },
    )
    print(f"Bucket '{MEAL_PHOTOS_BUCKET}' criado.")


if __name__ == "__main__":
    main()
