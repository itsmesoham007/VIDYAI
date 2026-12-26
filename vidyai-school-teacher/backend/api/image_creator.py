"""
VidyAI — AI Image Creator Router (Google Nano Banana 3)
Endpoints:
  POST   /api/image-creator/generate
  GET    /api/image-creator/history
  DELETE /api/image-creator/history/{image_id}

Powered by Google's `gemini-nano-banana-3` via `google-genai`
`client.models.generate_content(...)` with `response_modalities=["IMAGE"]`
and `image_config={"aspect_ratio": aspect_ratio, "image_size": resolution}` (1K / 2K / 4K).
"""

import os
import re
import uuid
import base64
import datetime
import traceback
from pathlib import Path
from typing import Dict, Any, List, Optional, Tuple

from fastapi import APIRouter, HTTPException, Request, Query
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

try:
    from google import genai
    from google.genai import types
    _GENAI_AVAILABLE = True
except ImportError:
    genai = None
    types = None
    _GENAI_AVAILABLE = False

from config import GEMINI_API_KEY
from billing_service import require_firebase_user
from portal_db import (
    get_user_subscription,
    save_generated_image,
    get_user_generated_images,
    count_user_generated_images_today,
    delete_user_generated_image,
)

router = APIRouter(prefix="/api/image-creator", tags=["AI Image Creator"])

BACKEND_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BACKEND_DIR / "static"
GENERATED_IMAGES_DIR = STATIC_DIR / "generated_images"
GENERATED_IMAGES_DIR.mkdir(parents=True, exist_ok=True)

FREE_DAILY_IMAGE_LIMIT = 3
PRIMARY_IMAGE_MODEL = "gemini-nano-banana-3"

ALLOWED_ASPECT_RATIOS: List[str] = ["1:1", "16:9", "4:3"]
ALLOWED_RESOLUTIONS: List[str] = ["1K", "2K", "4K"]

# For "photo" (Real Photo), keep empty so Nano Banana 3 outputs crisp, photorealistic images
# with zero forced cartoon/textbook wording.
STYLE_ENHANCEMENTS: Dict[str, str] = {
    "photo": "",
    "scientific-diagram": (
        "clear scientific textbook diagram, labeled parts, educational infographic, "
        "high detail, scientific illustration"
    ),
    "textbook-illustration": (
        "educational textbook illustration, clean, academic visual, student-friendly"
    ),
    "historical": (
        "vivid historical illustration, educational painting, historically accurate"
    ),
    "sketch": (
        "clean hand-drawn educational pencil/ink sketch, technical drawing"
    ),
}

MIME_TO_EXT: Dict[str, str] = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
}


class ImageCreatorRequest(BaseModel):
    prompt: str = Field(..., min_length=3, max_length=1000, description="Image prompt")
    style: str = Field(default="photo", description="Visual style preset (default: photo)")
    aspect_ratio: str = Field(default="4:3", description="Aspect ratio: 1:1, 16:9, or 4:3")
    resolution: Optional[str] = Field(
        default=None,
        description="Output resolution: 1K, 2K, or 4K (defaults to 4K for Pro, 1K for Free)",
    )


def _enhance_prompt(prompt: str, style: str) -> Tuple[str, str]:
    clean_prompt = re.sub(r"\s+", " ", (prompt or "").strip())
    if not clean_prompt:
        raise HTTPException(status_code=400, detail="Please enter an image prompt.")
    normalized_style = (style or "photo").strip().lower()
    if normalized_style not in STYLE_ENHANCEMENTS:
        normalized_style = "photo"
    suffix = STYLE_ENHANCEMENTS[normalized_style]
    if not suffix:
        return clean_prompt, normalized_style
    return f"{clean_prompt}, {suffix}", normalized_style


def _normalize_aspect_ratio(aspect_ratio: str) -> str:
    clean = (aspect_ratio or "4:3").strip()
    if clean not in ALLOWED_ASPECT_RATIOS:
        return "4:3"
    return clean


def _normalize_resolution(resolution: Optional[str], is_pro: bool) -> str:
    if isinstance(resolution, str) and resolution.strip():
        clean = resolution.strip().upper()
        if clean in ALLOWED_RESOLUTIONS:
            return clean
    return "4K" if is_pro else "1K"


def _get_quota_info(uid: str, is_pro: bool) -> Dict[str, Any]:
    used_today = count_user_generated_images_today(uid)
    if is_pro:
        return {
            "is_pro": True,
            "used_today": used_today,
            "daily_limit": None,
            "remaining_today": None,
            "unlimited": True,
        }
    remaining = max(0, FREE_DAILY_IMAGE_LIMIT - used_today)
    return {
        "is_pro": False,
        "used_today": used_today,
        "daily_limit": FREE_DAILY_IMAGE_LIMIT,
        "remaining_today": remaining,
        "unlimited": False,
    }


def _extract_bytes_and_mime_from_content(response: Any) -> Tuple[Optional[bytes], str]:
    candidates = getattr(response, "candidates", None) or []
    for cand in candidates:
        content = getattr(cand, "content", None)
        parts = getattr(content, "parts", None) or []
        for part in parts:
            inline = getattr(part, "inline_data", None)
            if inline and getattr(inline, "data", None):
                raw = inline.data
                if isinstance(raw, str):
                    raw = base64.b64decode(raw)
                mime = getattr(inline, "mime_type", None) or "image/png"
                return bytes(raw), mime
    return None, "image/png"


def _extract_error_status_and_message(err: Exception, api_key: str) -> Tuple[int, str]:
    raw_msg = str(err or "Unknown Gemini API error").strip()
    if api_key:
        raw_msg = raw_msg.replace(api_key, "[REDACTED]")

    status_code = getattr(err, "code", None) or getattr(err, "status_code", None)
    if isinstance(status_code, int) and 400 <= status_code <= 599:
        return status_code, raw_msg

    m = re.search(r"\b(400|401|403|404|429|500|502|503|504)\b", raw_msg)
    if m:
        return int(m.group(1)), raw_msg
    return 502, raw_msg


def _save_image_file(image_bytes: bytes, mime_type: str) -> Tuple[str, str]:
    ext = MIME_TO_EXT.get((mime_type or "").lower().strip(), "png")
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d_%H%M%S")
    filename = f"vidyai_{stamp}_{uuid.uuid4().hex[:10]}.{ext}"
    GENERATED_IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    target_path = GENERATED_IMAGES_DIR / filename
    target_path.write_bytes(image_bytes)
    return filename, f"/static/generated_images/{filename}"


@router.get("/history")
def get_image_history(
    request: Request,
    limit: int = Query(default=24, ge=1, le=100),
):
    """Returns the authenticated user's generated images and daily quota usage."""
    user = require_firebase_user(request.headers.get("authorization"))
    sub = get_user_subscription(user["uid"], user.get("email", ""))
    is_pro = bool(sub.get("is_pro", False))
    images = get_user_generated_images(user["uid"], limit=limit)
    quota = _get_quota_info(user["uid"], is_pro)
    return {
        "success": True,
        "images": images,
        "quota": quota,
    }


@router.post("/generate")
def generate_ai_image(payload: ImageCreatorRequest, request: Request):
    """
    Generates a photorealistic or educational image using Google's `gemini-nano-banana-3`
    via `client.models.generate_content(...)` with 1K / 2K / 4K resolution support.
    Auth required. Free users: 3 generations/day. VidyAI Pro users: unlimited.
    """
    user = require_firebase_user(request.headers.get("authorization"))
    uid = user["uid"]
    sub = get_user_subscription(uid, user.get("email", ""))
    is_pro = bool(sub.get("is_pro", False))

    used_today = count_user_generated_images_today(uid)
    if not is_pro and used_today >= FREE_DAILY_IMAGE_LIMIT:
        msg = (
            f"Daily free limit reached ({FREE_DAILY_IMAGE_LIMIT}/{FREE_DAILY_IMAGE_LIMIT}). "
            "Upgrade to VidyAI Pro for unlimited AI image generations."
        )
        return JSONResponse(
            status_code=429,
            content={"success": False, "error": msg, "detail": msg, "status_code": 429},
        )

    enhanced_prompt, normalized_style = _enhance_prompt(payload.prompt, payload.style)
    aspect_ratio = _normalize_aspect_ratio(payload.aspect_ratio)
    resolution = _normalize_resolution(payload.resolution, is_pro)

    api_key = (os.getenv("GEMINI_API_KEY") or GEMINI_API_KEY or "").strip()
    if not api_key:
        msg = "GEMINI_API_KEY is not configured on the server."
        print(f"[ImageCreator] ERROR: {msg}")
        return JSONResponse(
            status_code=503,
            content={"success": False, "error": msg, "detail": msg, "model": PRIMARY_IMAGE_MODEL, "status_code": 503},
        )
    if not _GENAI_AVAILABLE or genai is None or types is None:
        msg = "Google Gen AI SDK (google-genai) is not installed on the server."
        print(f"[ImageCreator] ERROR: {msg}")
        return JSONResponse(
            status_code=503,
            content={"success": False, "error": msg, "detail": msg, "model": PRIMARY_IMAGE_MODEL, "status_code": 503},
        )

    try:
        client = genai.Client(api_key=api_key)
        config_kwargs: Dict[str, Any] = {
            "response_modalities": ["IMAGE"],
            "image_config": {
                "aspect_ratio": aspect_ratio,
                "image_size": resolution,
            },
        }
        response = client.models.generate_content(
            model=PRIMARY_IMAGE_MODEL,
            contents=enhanced_prompt,
            config=types.GenerateContentConfig(**config_kwargs),
        )
        image_bytes, mime_type = _extract_bytes_and_mime_from_content(response)
        if not image_bytes:
            # Capture any text feedback/refusal reason returned by Gemini
            text_reason = ""
            for cand in (getattr(response, "candidates", None) or []):
                for part in (getattr(getattr(cand, "content", None), "parts", None) or []):
                    if getattr(part, "text", None):
                        text_reason += part.text.strip() + " "
                finish_reason = getattr(cand, "finish_reason", None)
                if finish_reason and not text_reason:
                    text_reason = f"Finish reason: {finish_reason}"
            msg = (
                f"{PRIMARY_IMAGE_MODEL} returned no image data. "
                + (text_reason.strip() or "Please try rephrasing your prompt.")
            )
            print(f"[ImageCreator] EMPTY IMAGE RESPONSE ({PRIMARY_IMAGE_MODEL}): {msg}")
            return JSONResponse(
                status_code=502,
                content={
                    "success": False,
                    "error": msg,
                    "detail": msg,
                    "model": PRIMARY_IMAGE_MODEL,
                    "status_code": 502,
                },
            )
    except Exception as err:
        status_code, exact_msg = _extract_error_status_and_message(err, api_key)
        print(
            f"[ImageCreator] Gemini API error on {PRIMARY_IMAGE_MODEL} "
            f"(HTTP {status_code}, {type(err).__name__}, aspect={aspect_ratio}, size={resolution}): {exact_msg}"
        )
        traceback.print_exc()
        return JSONResponse(
            status_code=status_code,
            content={
                "success": False,
                "error": exact_msg,
                "detail": exact_msg,
                "model": PRIMARY_IMAGE_MODEL,
                "status_code": status_code,
            },
        )

    _, image_url = _save_image_file(image_bytes, mime_type)

    record = save_generated_image(
        user_id=uid,
        prompt=payload.prompt.strip(),
        style=normalized_style,
        aspect_ratio=aspect_ratio,
        resolution=resolution,
        image_url=image_url,
        enhanced_prompt=enhanced_prompt,
        model_used=PRIMARY_IMAGE_MODEL,
    )

    quota = _get_quota_info(uid, is_pro)
    return {
        "success": True,
        "id": record["id"],
        "image_url": record["image_url"],
        "prompt": record["prompt"],
        "style": record["style"],
        "aspect_ratio": record["aspect_ratio"],
        "resolution": record["resolution"],
        "model_used": record["model_used"],
        "created_at": record["created_at"],
        "quota": quota,
    }


@router.delete("/history/{image_id}")
def delete_image_history_item(image_id: str, request: Request):
    """Deletes a generated image owned by the authenticated user."""
    user = require_firebase_user(request.headers.get("authorization"))
    deleted = delete_user_generated_image(user["uid"], image_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Image not found.")

    image_url = deleted.get("image_url") or ""
    if image_url.startswith("/static/generated_images/"):
        filename = Path(image_url).name
        candidate = (GENERATED_IMAGES_DIR / filename).resolve()
        try:
            if candidate.parent == GENERATED_IMAGES_DIR.resolve() and candidate.exists():
                candidate.unlink()
        except Exception as err:
            print(f"[ImageCreator] Could not remove local file {candidate}: {err}")

    return {"success": True, "deleted_id": image_id}
