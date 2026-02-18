# Source: https://www.youtube.com/watch?v=qfWpPEgea2A
from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from datetime import date, timedelta
from google import genai
from dotenv import load_dotenv
from sqlalchemy.orm import Session
import json
import os

from db.rds_db import SessionLocal
from db import models
from app.routers.auth_helpers import decode_token

load_dotenv("backend/.env")

router = APIRouter(prefix="/pantry/expiration", tags=["expiration"])
bearer = HTTPBearer(auto_error=True)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class ExpirationRecommendRequest(BaseModel):
    name: str
    category: str | None = None


@router.post("/recommend")
def recommend(
    req: ExpirationRecommendRequest,
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
):
    print("[expiration] Request received")
    print(f"Item name: {req.name}")
    print(f"Category hint: {req.category}")

    # who is asking
    token_data = decode_token(credentials.credentials)
    user_id = token_data.user_id

    user = db.query(models.User).filter(models.User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # don't call Gemini (also turns off spinner/info on the user)
    if not user.ai_enabled:
        print(f"[expiration] AI disabled for user_id={user_id}. Skipping Gemini.")
        return {"source": "disabled", "suggested_date": None}

    # basic env check
    api_key_present = bool(os.getenv("GEMINI_API_KEY"))
    print(f"GEMINI_API_KEY present: {api_key_present}")

    if not api_key_present:
        raise HTTPException(status_code=500, detail="Missing GEMINI_API_KEY")

    # initializing the client
    print("Initializing Gemini client...")
    client = genai.Client()

    # the prompt (if it starts becoming too inaccurate, change to be even more specific)
    prompt = f"""
Return ONLY valid JSON. No markdown. No extra text.

Schema:
{{
  "storage": "pantry" | "fridge" | "freezer",
  "min_days": integer,
  "max_days": integer
}}

Item:
name="{req.name}"
category_hint="{req.category}"
"""
    print("Prompt sent to Gemini:")
    print(prompt)

    print("Calling Gemini API...")
    resp = client.models.generate_content(
        model="gemini-3-flash-preview",
        contents=prompt,
    )

    print("Raw Gemini response:")
    print(resp.text)

    try:
        out = json.loads(resp.text)
        print("Parsed Gemini JSON:")
        print(out)
    except Exception as e:
        print("JSON parse failed")
        print("Raw text:", resp.text)
        raise HTTPException(
            status_code=502,
            detail=f"Bad JSON from Gemini: {resp.text}",
        )

    # compute da date
    min_d = int(out.get("min_days", 7))
    max_d = int(out.get("max_days", 14))
    midpoint = (min_d + max_d) // 2
    suggested = (date.today() + timedelta(days=midpoint)).isoformat()

    print(f"min_days={min_d}, max_days={max_d}, midpoint={midpoint}")
    print(f"Suggested expiration date: {suggested}")

    response = {
        "days_range": [min_d, max_d],
        "storage": out.get("storage", "pantry"),
        "suggested_date": suggested,
        "source": "llm",
    }

    print("Final response:")
    print(response)

    return response
