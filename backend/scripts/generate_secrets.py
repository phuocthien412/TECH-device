# scripts/generate_secrets.py
# Generate strong secrets for JWT and SMTP encryption.

from __future__ import annotations

import argparse
import secrets


def generate_secret(bytes_count: int = 48) -> str:
    return secrets.token_urlsafe(bytes_count)


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate strong secrets for TECH-device")
    parser.add_argument(
        "--previous-key",
        default="",
        help="Optional previous SECRET_KEY to keep during JWT rotation.",
    )
    args = parser.parse_args()

    secret_key = generate_secret(48)
    smtp_key = generate_secret(32)

    print("Copy these into your .env file:")
    print(f"SECRET_KEY={secret_key}")
    print(f"SECRET_KEY_PREVIOUS_KEYS={args.previous_key}")
    print(f"SMTP_ENCRYPTION_KEY={smtp_key}")
    print()
    print("Rotation flow:")
    print("1. Replace SECRET_KEY with the new value.")
    print("2. Put the old SECRET_KEY into SECRET_KEY_PREVIOUS_KEYS for one deploy cycle.")
    print("3. Keep SMTP_ENCRYPTION_KEY unchanged unless you plan to re-encrypt SMTP secrets.")


if __name__ == "__main__":
    main()
