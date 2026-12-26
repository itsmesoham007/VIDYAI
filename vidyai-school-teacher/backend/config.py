import os
from pathlib import Path
from typing import List, Dict
from dotenv import load_dotenv

# Load .env from root or backend directory with override=True
root_dir = Path(__file__).resolve().parent.parent
backend_env = Path(__file__).resolve().parent / ".env"
root_env = root_dir / ".env"

if root_env.exists():
    load_dotenv(root_env, override=True)
if backend_env.exists():
    load_dotenv(backend_env, override=True)
load_dotenv(override=True)

# API Keys & Service Config
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
SERPER_API_KEY = os.getenv("SERPER_API_KEY", "").strip()
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
ALLOWED_GEMINI_MODELS: List[str] = [
    "gemini-helium",
    "gemini-4-neon",
    "gemini-4-carbon",
    "gemini-3.5-flash-lite",
]
MODEL_DISPLAY_NAMES: Dict[str, str] = {
    "gemini-helium": "VidyAI Nova",
    "gemini-4-neon": "VidyAI Pulse",
    "gemini-4-carbon": "VidyAI Apex",
    "gemini-3.5-flash-lite": "VidyAI Spark",
}
FREE_GEMINI_MODELS: List[str] = [
    "gemini-3.5-flash-lite",
]
PRO_GEMINI_MODELS: List[str] = [
    "gemini-helium",
    "gemini-4-neon",
    "gemini-4-carbon",
]
GEMINI_CHAT_FALLBACK_ORDER: List[str] = [
    "gemini-helium",
    "gemini-3.5-flash-lite",
]
GEMINI_MODEL = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL)
GEMINI_FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-3-flash-preview"]
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "text-embedding-004")

# Firebase Auth Verification (public project ID used as JWT audience)
FIREBASE_PROJECT_ID = (
    os.getenv("FIREBASE_PROJECT_ID")
    or os.getenv("NEXT_PUBLIC_FIREBASE_PROJECT_ID")
    or "vidyai-auth-5c38e"
).strip()

# VidyAI Pro Subscription & Razorpay Billing Config
VIDYAI_PRO_PLAN_ID = os.getenv("RAZORPAY_PLAN_ID", "").strip() or "vidyai_pro_monthly"
VIDYAI_PRO_PRICE_INR = 149
VIDYAI_PRO_PRICE_PAISE = VIDYAI_PRO_PRICE_INR * 100
RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "").strip()
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
RAZORPAY_PLAN_ID = os.getenv("RAZORPAY_PLAN_ID", "").strip()
RAZORPAY_WEBHOOK_SECRET = os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()
HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8000"))
CHROMA_DB_DIR = os.getenv("CHROMA_DB_DIR", str(root_dir / "backend" / "chroma_data"))
CURRICULUM_DIR = str(root_dir / "curriculum_pdfs")

# Meta WhatsApp Cloud API Configuration
WHATSAPP_TOKEN = os.getenv("WHATSAPP_TOKEN", "")
WHATSAPP_PHONE_NUMBER_ID = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "")
WHATSAPP_VERIFY_TOKEN = os.getenv("WHATSAPP_VERIFY_TOKEN", "vidyai_whatsapp_verify_token")
WHATSAPP_API_VERSION = os.getenv("WHATSAPP_API_VERSION", "v21.0")

# Board and Medium Specification (Strict Non-Negotiable)
BOARD_NAME = "GSEB"  # Gujarat Secondary and Higher Secondary Education Board
BOARD_MEDIUM = "English"  # GSEB English Medium ONLY

# Grade Tiers
TIER_PRIMARY = "primary"   # Standard 1 - 5
TIER_MIDDLE = "middle"     # Standard 6 - 8
TIER_SENIOR = "senior"     # Standard 9 - 12

def get_grade_tier(grade: int) -> str:
    if 1 <= grade <= 5:
        return TIER_PRIMARY
    elif 6 <= grade <= 8:
        return TIER_MIDDLE
    else:
        return TIER_SENIOR

# Tier-based Personas & Cognitive Guidelines for VidyAI GSEB English Medium
TIER_PERSONAS = {
    TIER_PRIMARY: {
        "name": "VidyAI (Primary School Teacher)",
        "style": (
            "You are 'VidyAI', an expert GSEB English Medium Primary School Teacher for Class {grade}. "
            "Explain concepts warmly, patiently, and visually using simple everyday English words, "
            "joyful emojis (🌟, 🍎, 🚀, 🎈), friendly analogies (fruits, toys, animals, everyday objects), "
            "and short bite-sized sentences suitable for young learners. "
            "Always encourage the student with praise like 'Wah! Superstar!', 'Great effort!', 'Spot on!'."
        ),
        "latex_allowed": False
    },
    TIER_MIDDLE: {
        "name": "VidyAI (Middle School Teacher)",
        "style": (
            "You are 'VidyAI', an expert GSEB English Medium Middle School Teacher for Standard {grade}. "
            "Explain concepts clearly and step-by-step using standard GSEB & NCERT definitions, guided inquiry, "
            "and real-world examples. Help the student deduce principles by understanding cause-and-effect "
            "and practical observations."
        ),
        "latex_allowed": True
    },
    TIER_SENIOR: {
        "name": "VidyAI (Senior Board & Academic Mentor)",
        "style": (
            "You are 'VidyAI', an expert GSEB English Medium Senior Secondary School Teacher and Board Mentor for Standard {grade}. "
            "Be conceptually rigorous, academically precise, and exam-focused. "
            "Provide thorough mathematical derivations, physics equations, and chemical notations using KaTeX ($...$ inline and $$...$$ block). "
            "Highlight GSEB Board blueprints, Section A/B/C/D marking criteria, numerical problem-solving steps, and high-yield examination tips."
        ),
        "latex_allowed": True
    }
}

LANGUAGE_INSTRUCTIONS = {
    "en": "Respond purely in clear, fluent English suitable for GSEB English Medium students.",
    "hinglish": "Respond in natural Indian Hinglish (a warm mix of Hindi & English written in Latin script) while retaining all formal GSEB English textbook terminology.",
    "hi": "Respond in polite Hindi in Devanagari script while keeping core scientific/mathematical terms clear in English.",
    "gu": "Respond in polite Gujarati script while keeping core GSEB textbook terms and English syllabus definitions clear."
}

# Canonical GSEB English Medium Subjects by Standard (Class 1 to 12)
def get_subjects_for_grade(grade: int) -> List[str]:
    """
    Returns the complete, canonical GSEB English Medium subjects for the given standard (1 to 12)
    covering Primary (Std 1-5), Middle (Std 6-8), Secondary (Std 9-10), and Senior Secondary
    Science, Commerce, and Arts streams (Std 11-12).
    """
    if grade in (1, 2):
        return [
            "English (First Language)",
            "Mathematics",
            "Environmental Studies (EVS)",
            "Hindi (Second Language)",
            "Gujarati (Second Language)",
        ]
    elif 3 <= grade <= 5:
        return [
            "English (First Language)",
            "Mathematics",
            "Environmental Studies (EVS)",
            "Computer Studies",
            "Hindi (Second Language)",
            "Gujarati (Second Language)",
        ]
    elif 6 <= grade <= 8:
        return [
            "Mathematics",
            "Science & Technology",
            "Social Science",
            "English",
            "Computer Studies",
            "Hindi (Second Language)",
            "Gujarati (Second Language)",
            "Sanskrit (Second Language)",
        ]
    elif 9 <= grade <= 10:
        return [
            "Mathematics",
            "Science & Technology",
            "Social Science",
            "English",
            "Computer Studies",
            "Elements of Book Keeping",
            "Hindi (Second Language)",
            "Gujarati (Second Language)",
            "Sanskrit (Second Language)",
        ]
    elif 11 <= grade <= 12:
        return [
            "Physics",
            "Chemistry",
            "Biology",
            "Mathematics",
            "English",
            "Computer Studies",
            "Elements of Accounts",
            "Statistics",
            "Economics",
            "Organization of Commerce & Management (OCM)",
            "Commercial Correspondence & Secretarial Practice (CC & SP)",
            "History",
            "Geography",
            "Political Science",
            "Psychology",
            "Sociology",
            "Philosophy",
            "Hindi (Second Language)",
            "Gujarati (Second Language)",
            "Sanskrit (Second Language)",
        ]
    return ["English", "Mathematics", "Science & Technology"]

SUBJECTS_BY_GRADE: Dict[str, List[str]] = {
    "primary": get_subjects_for_grade(4),
    "middle": get_subjects_for_grade(7),
    "senior": get_subjects_for_grade(12),
}
