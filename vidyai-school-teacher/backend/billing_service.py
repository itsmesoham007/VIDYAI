"""
VidyAI Pro — Firebase Token Verification & Razorpay Billing Service
Handles:
- Cryptographic Firebase ID token verification (RS256 via google-auth, lightweight for Render free tier)
- Razorpay subscription creation (with INR order fallback if RAZORPAY_PLAN_ID is unset)
- Constant-time HMAC-SHA256 payment & webhook signature verification
- Subscription activation, renewal, cancellation, and halting linked to Firebase UID
"""

import os
import hmac
import json
import hashlib
import datetime
from typing import Dict, Any, Optional, Tuple
from fastapi import HTTPException

try:
    import razorpay  # type: ignore
except ImportError:
    razorpay = None

try:
    from google.oauth2 import id_token as google_id_token
    from google.auth.transport import requests as google_auth_requests
    _GOOGLE_AUTH_AVAILABLE = True
except ImportError:
    google_id_token = None
    google_auth_requests = None
    _GOOGLE_AUTH_AVAILABLE = False

from config import (
    PRO_GEMINI_MODELS,
    VIDYAI_PRO_PLAN_ID,
    VIDYAI_PRO_PRICE_INR,
    VIDYAI_PRO_PRICE_PAISE,
    FIREBASE_PROJECT_ID,
)
from portal_db import (
    get_user_subscription,
    set_pending_razorpay_reference,
    get_subscription_by_razorpay_id,
    activate_user_pro,
    revoke_user_pro,
    record_billing_event,
)

_GOOGLE_REQUEST = google_auth_requests.Request() if _GOOGLE_AUTH_AVAILABLE else None


def get_razorpay_config() -> Dict[str, str]:
    """Reads Razorpay credentials dynamically from environment variables."""
    return {
        "key_id": os.getenv("RAZORPAY_KEY_ID", "").strip(),
        "key_secret": os.getenv("RAZORPAY_KEY_SECRET", "").strip(),
        "plan_id": os.getenv("RAZORPAY_PLAN_ID", "").strip(),
        "webhook_secret": os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip(),
    }


def is_billing_configured() -> bool:
    cfg = get_razorpay_config()
    return bool(cfg["key_id"] and cfg["key_secret"] and razorpay is not None)


def get_firebase_project_id() -> str:
    return (
        os.getenv("FIREBASE_PROJECT_ID")
        or os.getenv("NEXT_PUBLIC_FIREBASE_PROJECT_ID")
        or FIREBASE_PROJECT_ID
        or "vidyai-auth-5c38e"
    ).strip()


def is_pro_model(model_id: Optional[str]) -> bool:
    return isinstance(model_id, str) and model_id.strip() in PRO_GEMINI_MODELS


def get_razorpay_client():
    cfg = get_razorpay_config()
    if razorpay is None:
        raise HTTPException(
            status_code=503,
            detail="Razorpay SDK is not installed on the server."
        )
    if not cfg["key_id"] or not cfg["key_secret"]:
        raise HTTPException(
            status_code=503,
            detail="Razorpay billing is not configured on the server yet. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET."
        )
    return razorpay.Client(auth=(cfg["key_id"], cfg["key_secret"])), cfg


def extract_bearer_token(authorization_header: Optional[str]) -> Optional[str]:
    if not authorization_header or not isinstance(authorization_header, str):
        return None
    parts = authorization_header.strip().split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer" and parts[1].strip():
        return parts[1].strip()
    return None


def verify_firebase_bearer_token(authorization_header: Optional[str]) -> Optional[Dict[str, str]]:
    """
    Cryptographically verifies a Firebase Auth ID token sent in Authorization: Bearer <token>.
    Returns {'uid', 'email', 'name'} if valid, or None if missing/invalid/expired.
    """
    token = extract_bearer_token(authorization_header)
    if not token:
        return None
    if not _GOOGLE_AUTH_AVAILABLE or _GOOGLE_REQUEST is None or google_id_token is None:
        print("[Auth] google-auth library missing; cannot verify Firebase token.")
        return None

    project_id = get_firebase_project_id()
    try:
        decoded = google_id_token.verify_firebase_token(
            token,
            _GOOGLE_REQUEST,
            audience=project_id,
        )
        uid = decoded.get("user_id") or decoded.get("sub")
        if not uid:
            return None
        return {
            "uid": str(uid),
            "email": str(decoded.get("email") or ""),
            "name": str(decoded.get("name") or ""),
        }
    except Exception as e:
        print(f"[Auth] Firebase ID token verification failed: {e}")
        return None


def require_firebase_user(authorization_header: Optional[str]) -> Dict[str, str]:
    user = verify_firebase_bearer_token(authorization_header)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Please sign in with Google or Email to continue."
        )
    return user


def format_subscription_response(sub: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "uid": sub.get("uid", ""),
        "is_pro": bool(sub.get("is_pro", False)),
        "plan_id": sub.get("plan_id") or "",
        "razorpay_subscription_id": sub.get("razorpay_subscription_id") or "",
        "razorpay_order_id": sub.get("razorpay_order_id") or "",
        "subscription_status": sub.get("subscription_status") or "free",
        "pro_expires_at": sub.get("pro_expires_at"),
        "price_inr": VIDYAI_PRO_PRICE_INR,
        "billing_configured": is_billing_configured(),
    }


def check_user_can_use_model(model_id: str, authorization_header: Optional[str]) -> Tuple[bool, Optional[Dict[str, str]]]:
    """
    Enforces server-side Pro entitlement for VidyAI Nova (gemini-helium), VidyAI Pulse (gemini-4-neon), and VidyAI Apex (gemini-4-carbon).
    Raises HTTP 403 with exact message if a non-Pro or unauthenticated caller requests a Pro model.
    """
    user = verify_firebase_bearer_token(authorization_header)
    if not is_pro_model(model_id):
        return True, user

    if not user:
        raise HTTPException(
            status_code=403,
            detail="VidyAI Pro subscription required for this model"
        )

    sub = get_user_subscription(user["uid"], user.get("email", ""))
    if not sub.get("is_pro"):
        raise HTTPException(
            status_code=403,
            detail="VidyAI Pro subscription required for this model"
        )

    return True, user


def verify_payment_signature(
    razorpay_payment_id: str,
    razorpay_signature: str,
    razorpay_subscription_id: str = "",
    razorpay_order_id: str = "",
    key_secret: Optional[str] = None,
) -> bool:
    """Constant-time HMAC-SHA256 verification for Razorpay subscription or order checkout."""
    secret = (key_secret if key_secret is not None else get_razorpay_config()["key_secret"]).strip()
    if not secret or not razorpay_payment_id or not razorpay_signature:
        return False

    if razorpay_subscription_id:
        message = f"{razorpay_payment_id.strip()}|{razorpay_subscription_id.strip()}"
    elif razorpay_order_id:
        message = f"{razorpay_order_id.strip()}|{razorpay_payment_id.strip()}"
    else:
        return False

    expected = hmac.new(
        secret.encode("utf-8"),
        message.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, razorpay_signature.strip())


def verify_webhook_signature(
    raw_body: bytes,
    signature_header: Optional[str],
    webhook_secret: Optional[str] = None,
) -> bool:
    """Constant-time HMAC-SHA256 verification for Razorpay webhook X-Razorpay-Signature header."""
    secret = (webhook_secret if webhook_secret is not None else get_razorpay_config()["webhook_secret"]).strip()
    if not secret or not signature_header or not raw_body:
        return False

    expected = hmac.new(
        secret.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature_header.strip())


def _epoch_to_iso_utc(ts: Any) -> Optional[str]:
    try:
        if ts is None:
            return None
        epoch = int(ts)
        if epoch <= 0:
            return None
        return datetime.datetime.fromtimestamp(epoch, tz=datetime.timezone.utc).isoformat()
    except Exception:
        return None


def create_pro_checkout(uid: str, email: str = "", name: str = "") -> Dict[str, Any]:
    """Creates a Razorpay Subscription (preferred when RAZORPAY_PLAN_ID is set) or an INR 149 Order fallback."""
    client, cfg = get_razorpay_client()
    notes = {
        "firebase_uid": uid,
        "email": email,
        "product": "vidyai_pro",
    }

    if cfg["plan_id"]:
        try:
            rzp_sub = client.subscription.create({
                "plan_id": cfg["plan_id"],
                "customer_notify": 1,
                "total_count": 120,
                "notes": notes,
            })
            sub_id = str(rzp_sub.get("id") or "")
            if not sub_id:
                raise ValueError("Razorpay did not return a subscription ID")

            set_pending_razorpay_reference(
                uid=uid,
                email=email,
                plan_id=cfg["plan_id"],
                razorpay_subscription_id=sub_id,
            )
            return {
                "status": "success",
                "mode": "subscription",
                "key_id": cfg["key_id"],
                "subscription_id": sub_id,
                "order_id": None,
                "plan_id": cfg["plan_id"],
                "amount_paise": VIDYAI_PRO_PRICE_PAISE,
                "price_inr": VIDYAI_PRO_PRICE_INR,
                "currency": "INR",
                "name": "VidyAI Pro",
                "description": "Unlock VidyAI Nova, Pulse & Apex (Monthly)",
            }
        except HTTPException:
            raise
        except Exception as e:
            print(f"[Billing] Razorpay subscription creation error: {e}")
            raise HTTPException(
                status_code=502,
                detail=f"Failed to create Razorpay subscription: {str(e)}"
            )

    # Order fallback (useful when only RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET are configured for testing)
    try:
        receipt = f"vidyai_pro_{uid[:18]}_{int(datetime.datetime.now(datetime.timezone.utc).timestamp())}"
        rzp_order = client.order.create({
            "amount": VIDYAI_PRO_PRICE_PAISE,
            "currency": "INR",
            "receipt": receipt[:40],
            "notes": notes,
        })
        order_id = str(rzp_order.get("id") or "")
        if not order_id:
            raise ValueError("Razorpay did not return an order ID")

        set_pending_razorpay_reference(
            uid=uid,
            email=email,
            plan_id=VIDYAI_PRO_PLAN_ID,
            razorpay_order_id=order_id,
        )
        return {
            "status": "success",
            "mode": "order",
            "key_id": cfg["key_id"],
            "subscription_id": None,
            "order_id": order_id,
            "plan_id": VIDYAI_PRO_PLAN_ID,
            "amount_paise": VIDYAI_PRO_PRICE_PAISE,
            "price_inr": VIDYAI_PRO_PRICE_INR,
            "currency": "INR",
            "name": "VidyAI Pro",
            "description": "Unlock VidyAI Nova, Pulse & Apex (30 Days)",
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"[Billing] Razorpay order creation error: {e}")
        raise HTTPException(
            status_code=502,
            detail=f"Failed to create Razorpay checkout order: {str(e)}"
        )


def verify_and_activate_pro(
    uid: str,
    email: str,
    razorpay_payment_id: str,
    razorpay_signature: str,
    razorpay_subscription_id: Optional[str] = None,
    razorpay_order_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Verifies Razorpay HMAC-SHA256 signature & ownership, then marks the user as VidyAI Pro."""
    cfg = get_razorpay_config()
    if not cfg["key_secret"]:
        raise HTTPException(
            status_code=503,
            detail="Razorpay billing secret is not configured on the server."
        )

    sub_id = (razorpay_subscription_id or "").strip()
    order_id = (razorpay_order_id or "").strip()
    payment_id = (razorpay_payment_id or "").strip()

    if not sub_id and not order_id:
        raise HTTPException(
            status_code=400,
            detail="Missing razorpay_subscription_id or razorpay_order_id."
        )

    # Verify ownership against pending record if present
    existing_ref = get_subscription_by_razorpay_id(
        razorpay_subscription_id=sub_id,
        razorpay_order_id=order_id,
    )
    if existing_ref and existing_ref.get("uid") and existing_ref["uid"] != uid:
        raise HTTPException(
            status_code=403,
            detail="This payment reference does not belong to the signed-in account."
        )

    valid = verify_payment_signature(
        razorpay_payment_id=payment_id,
        razorpay_signature=razorpay_signature,
        razorpay_subscription_id=sub_id,
        razorpay_order_id=order_id,
        key_secret=cfg["key_secret"],
    )
    if not valid:
        raise HTTPException(
            status_code=400,
            detail="Invalid Razorpay payment signature."
        )

    # Determine expiry date from Razorpay subscription period end if available
    pro_expires_at: Optional[str] = None
    plan_id = cfg["plan_id"] or VIDYAI_PRO_PLAN_ID
    if sub_id and razorpay is not None and cfg["key_id"]:
        try:
            client = razorpay.Client(auth=(cfg["key_id"], cfg["key_secret"]))
            remote_sub = client.subscription.fetch(sub_id)
            if remote_sub.get("plan_id"):
                plan_id = str(remote_sub["plan_id"])
            pro_expires_at = _epoch_to_iso_utc(remote_sub.get("current_end"))
        except Exception as e:
            print(f"[Billing] Could not fetch subscription expiry (using 31-day window): {e}")

    updated = activate_user_pro(
        uid=uid,
        email=email,
        plan_id=plan_id,
        razorpay_subscription_id=sub_id,
        razorpay_order_id=order_id,
        razorpay_payment_id=payment_id,
        pro_expires_at=pro_expires_at,
    )
    return {
        "status": "success",
        "subscription": format_subscription_response(updated),
    }


def process_razorpay_webhook(
    raw_body: bytes,
    signature_header: Optional[str],
    event_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Handles signed Razorpay webhook events for subscription lifecycle management."""
    cfg = get_razorpay_config()
    if not cfg["webhook_secret"]:
        raise HTTPException(
            status_code=503,
            detail="RAZORPAY_WEBHOOK_SECRET is not configured on the server."
        )
    if not verify_webhook_signature(raw_body, signature_header, cfg["webhook_secret"]):
        raise HTTPException(
            status_code=400,
            detail="Invalid Razorpay webhook signature."
        )

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid webhook JSON payload.")

    event_type = str(payload.get("event") or "").strip()
    sub_entity = (payload.get("payload") or {}).get("subscription", {}).get("entity") or {}
    pay_entity = (payload.get("payload") or {}).get("payment", {}).get("entity") or {}

    rzp_sub_id = str(sub_entity.get("id") or pay_entity.get("subscription_id") or "").strip()
    rzp_payment_id = str(pay_entity.get("id") or "").strip()
    plan_id = str(sub_entity.get("plan_id") or cfg["plan_id"] or VIDYAI_PRO_PLAN_ID).strip()
    notes = sub_entity.get("notes") or pay_entity.get("notes") or {}
    uid = str(notes.get("firebase_uid") or "").strip()
    email = str(notes.get("email") or pay_entity.get("email") or "").strip()

    if not uid and rzp_sub_id:
        existing = get_subscription_by_razorpay_id(razorpay_subscription_id=rzp_sub_id)
        if existing:
            uid = existing.get("uid", "")
            email = email or existing.get("email", "")

    # Idempotency guard
    if event_id and not record_billing_event(
        event_id=event_id,
        event_type=event_type,
        razorpay_subscription_id=rzp_sub_id,
        uid=uid,
        payload_json=raw_body.decode("utf-8", errors="ignore"),
    ):
        return {"status": "duplicate_ignored", "event": event_type}

    if event_type in ("subscription.activated", "subscription.charged"):
        if not uid:
            print(f"[Billing Webhook] {event_type} ignored: no matching Firebase UID for sub={rzp_sub_id}")
            return {"status": "ignored", "reason": "user_not_found", "event": event_type}

        current_end_iso = _epoch_to_iso_utc(sub_entity.get("current_end"))
        if not current_end_iso:
            current_end_iso = (
                datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=32)
            ).isoformat()

        updated = activate_user_pro(
            uid=uid,
            email=email,
            plan_id=plan_id,
            razorpay_subscription_id=rzp_sub_id,
            razorpay_payment_id=rzp_payment_id,
            pro_expires_at=current_end_iso,
        )
        return {
            "status": "processed",
            "event": event_type,
            "subscription": format_subscription_response(updated),
        }

    if event_type in ("subscription.cancelled", "subscription.halted"):
        if not uid:
            return {"status": "ignored", "reason": "user_not_found", "event": event_type}
        new_status = "cancelled" if event_type == "subscription.cancelled" else "halted"
        updated = revoke_user_pro(
            uid=uid,
            subscription_status=new_status,
            razorpay_subscription_id=rzp_sub_id,
        )
        return {
            "status": "processed",
            "event": event_type,
            "subscription": format_subscription_response(updated) if updated else None,
        }

    return {"status": "ignored", "event": event_type}


def cancel_user_subscription(uid: str, email: str = "") -> Dict[str, Any]:
    """Cancels the authenticated user's Razorpay subscription (if active) and updates local status."""
    sub = get_user_subscription(uid, email)
    rzp_sub_id = str(sub.get("razorpay_subscription_id") or "").strip()

    if rzp_sub_id and is_billing_configured():
        try:
            client, _ = get_razorpay_client()
            client.subscription.cancel(rzp_sub_id)
        except Exception as err:
            print(f"[Billing] Razorpay cancel warning for {rzp_sub_id}: {err}")

    updated = revoke_user_pro(
        uid=uid,
        subscription_status="cancelled",
        razorpay_subscription_id=rzp_sub_id,
    )
    if not updated:
        updated = sub
    return {
        "status": "cancelled",
        "subscription": format_subscription_response(updated),
    }
