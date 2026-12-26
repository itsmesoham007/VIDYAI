"""
VidyAI — AI Image Creator Router
Endpoint: POST /api/image-creator/generate
          GET  /api/image-creator/history
          DELETE /api/image-creator/history/{image_id}

Uses Google AI Studio's Imagen 3 (`imagen-3.0-generate-002`) via `google-genai`
(`client.models.generate_images`), with clean fallback to native Gemini Developer API
image generation models (`generate_content`) when running on a Gemini Developer API key
that restricts `generate_images` to Enterprise/Vertex mode.
"""

import os
import re
import uuid
import base64
import datetime
from pathlib import Path
from typing import Dict, Any, List, Optional, Tuple

from fastapi import APIRouter, HTTPException, Request, Query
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
PRIMARY_IMAGEN_MODEL = "imagen-3.0-generate-002"
DEV_API_IMAGE_FALLBACK_MODELS: List[str] = [
    "gemini-2.5-flash-image",
    "gemini-3.1-flash-image",
    "gemini-3.1-flash-lite-image",
]

ALLOWED_ASPECT_RATIOS: List[str] = ["1:1", "16:9", "4:3"]

STYLE_ENHANCEMENTS: Dict[str, str] = {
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
    "photo": (
        "realistic educational photograph, clear documentary style"
    ),
}

MIME_TO_EXT: Dict[str, str] = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
}


class ImageCreatorRequest(BaseModel):
    prompt: str = Field(..., min_length=3, max_length=1000, description="Educational image prompt")
    style: str = Field(default="textbook-illustration", description="Visual style preset")
    aspect_ratio: str = Field(default="4:3", description="Aspect ratio: 1:1, 16:9, or 4:3")


def _enhance_prompt(prompt: str, style: str) -> Tuple[str, str]:
    clean_prompt = re.sub(r"\s+", " ", (prompt or "").strip())
    if not clean_prompt:
        raise HTTPException(status_code=400, detail="Please enter an image prompt.")
    normalized_style = (style or "textbook-illustration").strip().lower()
    if normalized_style not in STYLE_ENHANCEMENTS:
        normalized_style = "textbook-illustration"
    suffix = STYLE_ENHANCEMENTS[normalized_style]
    return f"{clean_prompt}, {suffix}", normalized_style


def _normalize_aspect_ratio(aspect_ratio: str) -> str:
    clean = (aspect_ratio or "4:3").strip()
    if clean not in ALLOWED_ASPECT_RATIOS:
        return "4:3"
    return clean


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


def _extract_bytes_and_mime_from_imagen(response: Any) -> Tuple[Optional[bytes], str]:
    images = getattr(response, "generated_images", None) or []
    for item in images:
        img = getattr(item, "image", None)
        raw = getattr(img, "image_bytes", None) if img else None
        if raw:
            if isinstance(raw, str):
                raw = base64.b64decode(raw)
            mime = getattr(img, "mime_type", None) or "image/png"
            return bytes(raw), mime
    return None, "image/png"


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


def _generate_image_bytes(enhanced_prompt: str, aspect_ratio: str) -> Tuple[bytes, str, str]:
    """
    Calls Google AI Studio Imagen 3 (`imagen-3.0-generate-002`) first via `generate_images`.
    If running under a Gemini Developer API key where `generate_images` is unsupported,
    falls back cleanly to native Gemini image models via `generate_content`.
    Returns (image_bytes, mime_type, model_used).
    """
    api_key = (os.getenv("GEMINI_API_KEY") or GEMINI_API_KEY or "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Image generation API key is not configured on the server."
        )
    if not _GENAI_AVAILABLE or genai is None or types is None:
        raise HTTPException(
            status_code=503,
            detail="Google Gen AI SDK is not installed on the server."
        )

    client = genai.Client(api_key=api_key)
    last_error: Optional[Exception] = None
    saw_quota_error = False

    # 1. Primary call: Imagen 3 (exact requested model & config)
    try:
        imagen_response = client.models.generate_images(
            model=PRIMARY_IMAGEN_MODEL,
            prompt=enhanced_prompt,
            config={"number_of_images": 1, "aspect_ratio": aspect_ratio},
        )
        img_bytes, mime = _extract_bytes_and_mime_from_imagen(imagen_response)
        if img_bytes:
            return img_bytes, mime, PRIMARY_IMAGEN_MODEL
    except Exception as err:
        last_error = err
        msg = str(err or "").lower()
        if any(k in msg for k in ("429", "resource_exhausted", "quota", "rate limit")):
            saw_quota_error = True
        print(f"[ImageCreator] {PRIMARY_IMAGEN_MODEL} unavailable ({type(err).__name__}): {str(err)[:220]}")

    # 2. Fallback: Gemini Developer API native image generation models (AI Studio)
    content_prompt = f"{enhanced_prompt}. Aspect ratio {aspect_ratio}."
    for fallback_model in DEV_API_IMAGE_FALLBACK_MODELS:
        try:
            gen_config_kwargs: Dict[str, Any] = {"response_modalities": ["IMAGE"]}
            if hasattr(types, "ImageConfig"):
                gen_config_kwargs["image_config"] = types.ImageConfig(aspect_ratio=aspect_ratio)
            content_response = client.models.generate_content(
                model=fallback_model,
                contents=content_prompt,
                config=types.GenerateContentConfig(**gen_config_kwargs),
            )
            img_bytes, mime = _extract_bytes_and_mime_from_content(content_response)
            if img_bytes:
                return img_bytes, mime, fallback_model
        except Exception as err:
            last_error = err
            msg = str(err or "").lower()
            if any(k in msg for k in ("429", "resource_exhausted", "quota", "rate limit")):
                saw_quota_error = True
            print(f"[ImageCreator] {fallback_model} failed ({type(err).__name__}): {str(err)[:220]}")

    if saw_quota_error:
        raise HTTPException(
            status_code=429,
            detail=(
                "Image generation quota on the server's Google AI Studio API key is currently exhausted. "
                "Please enable billing on Google AI Studio or try again later."
            ),
        )

    err_detail = str(last_error) if last_error else "No image data returned by Google AI Studio."
    raise HTTPException(
        status_code=502,
        detail=f"Image generation failed. {err_detail[:240]}",
    )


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
    Generates an educational image using Imagen 3 (with Google AI Studio fallback).
    Auth required. Free users: 3 generations/day. VidyAI Pro users: unlimited.
    """
    user = require_firebase_user(request.headers.get("authorization"))
    uid = user["uid"]
    sub = get_user_subscription(uid, user.get("email", ""))
    is_pro = bool(sub.get("is_pro", False))

    used_today = count_user_generated_images_today(uid)
    if not is_pro and used_today >= FREE_DAILY_IMAGE_LIMIT:
        raise HTTPException(
            status_code=429,
            detail=(
                f"Daily free limit reached ({FREE_DAILY_IMAGE_LIMIT}/{FREE_DAILY_IMAGE_LIMIT}). "
                "Upgrade to VidyAI Pro for unlimited AI image generations."
            ),
        )

    enhanced_prompt, normalized_style = _enhance_prompt(payload.prompt, payload.style)
    aspect_ratio = _normalize_aspect_ratio(payload.aspect_ratio)

    image_bytes, mime_type, model_used = _generate_image_bytes(enhanced_prompt, aspect_ratio)
    _, image_url = _save_image_file(image_bytes, mime_type)

    record = save_generated_image(
        user_id=uid,
        prompt=payload.prompt.strip(),
        style=normalized_style,
        aspect_ratio=aspect_ratio,
        image_url=image_url,
        enhanced_prompt=enhanced_prompt,
        model_used=model_used,
    )

    quota = _get_quota_info(uid, is_pro)
    return {
        "success": True,
        "id": record["id"],
        "image_url": record["image_url"],
        "prompt": record["prompt"],
        "style": record["style"],
        "aspect_ratio": record["aspect_ratio"],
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
