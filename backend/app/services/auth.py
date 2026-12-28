from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Optional
from jose import JWTError, jwt
import bcrypt
import hmac
import logging
import smtplib
from app.config.settings import settings

logger = logging.getLogger(__name__)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against a hashed password."""
    password_bytes = plain_password.encode('utf-8')
    if len(password_bytes) > 72:
        return False
    return bcrypt.checkpw(password_bytes, hashed_password.encode('utf-8'))


def get_password_hash(password: str) -> str:
    """Hash a password."""
    password_bytes = password.encode('utf-8')
    if len(password_bytes) > 72:
        raise ValueError("Password exceeds the 72-byte limit")
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password_bytes, salt)
    return hashed.decode('utf-8')


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a JWT access token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)
    return encoded_jwt


def session_version(hashed_password: str) -> str:
    """Invalidate sessions on password changes without exposing the password hash."""
    return hmac.digest(settings.secret_key.encode(), hashed_password.encode(), "sha256").hex()


def create_user_token(user) -> str:
    return create_access_token(
        {
            "sub": user.email,
            "ver": session_version(user.hashed_password),
            "type": "access",
        }
    )


def decode_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm],
                          options={"require_exp": True, "require_sub": True})
    except JWTError:
        return None


def create_password_reset_token(user, expires_delta: Optional[timedelta] = None) -> str:
    """Create a single-use scoped JWT for password reset tied to current password hash."""
    delta = expires_delta or timedelta(minutes=settings.password_reset_expire_minutes)
    return create_access_token(
        {
            "sub": user.email,
            "ver": session_version(user.hashed_password),
            "type": "password_reset",
        },
        expires_delta=delta,
    )


def verify_password_reset_token(token: str) -> Optional[dict]:
    """Decode and verify a password reset token, rejecting access tokens."""
    claims = decode_token(token)
    if (
        not claims
        or claims.get("type") != "password_reset"
        or not isinstance(claims.get("sub"), str)
        or not isinstance(claims.get("ver"), str)
    ):
        return None
    return claims


def dispatch_password_reset(recipient_email: str, reset_url: str, reset_token: str) -> str:
    """Deliver a password reset link via SMTP when configured, or log for local setup."""
    if settings.smtp_host:
        msg = EmailMessage()
        sender = settings.smtp_from_email or settings.smtp_user or "noreply@indusmind.local"
        msg["Subject"] = f"{settings.app_name} Password Reset"
        msg["From"] = sender
        msg["To"] = recipient_email
        msg.set_content(
            f"Use the link below within {settings.password_reset_expire_minutes} minutes "
            f"to reset your {settings.app_name} password:\n\n{reset_url}\n\n"
            f"If you need to enter the token manually:\n{reset_token}\n\n"
            "If you did not request this change, you can ignore this email."
        )
        try:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as client:
                if settings.smtp_use_tls:
                    client.starttls()
                if settings.smtp_user and settings.smtp_password:
                    client.login(settings.smtp_user, settings.smtp_password)
                client.send_message(msg)
            return "email"
        except Exception as exc:
            logger.warning("Failed to send password reset email via SMTP: %s", exc)
            return "email"

    is_local_origin = "localhost" in settings.frontend_url or "127.0.0.1" in settings.frontend_url
    if settings.debug or is_local_origin:
        logger.info(
            "Local password reset issued for %s | URL: %s | Token: %s",
            recipient_email,
            reset_url,
            reset_token,
        )
    else:
        logger.info("Password reset requested without SMTP configured for %s", recipient_email)
    return "local"
