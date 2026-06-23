"""
Task extraction using Groq's free-tier API (llama-3.3-70b-versatile).

Groq is OpenAI-API-compatible, so we use the same openai SDK — just with
a different base_url and api_key. No extra package needed.
"""

import json
from datetime import datetime
from openai import AsyncOpenAI
from app.core.config import settings
from app.models.task import RawTaskInput

_client: AsyncOpenAI | None = None


def _get_client() -> AsyncOpenAI:
    global _client
    if _client is None:
        if not settings.groq_api_key:
            raise ValueError(
                "GROQ_API_KEY is not set. Add it to your .env file. "
                "Get a free key at https://console.groq.com"
            )
        # Groq is OpenAI-compatible — just swap base_url
        _client = AsyncOpenAI(
            api_key=settings.groq_api_key,
            base_url="https://api.groq.com/openai/v1",
        )
    return _client


SYSTEM_PROMPT = """You are a task extraction engine for a personal scheduler app.
Given a free-form sentence (typed or spoken) describing what the user needs to do,
extract a list of discrete, schedulable tasks.

Rules:
- Split compound sentences into separate tasks. "gym and finish my assignment" = 2 tasks.
- category must be one of: study, project, health, fixed, break, plan
  - Use "fixed" ONLY if the user gives a specific clock time (e.g. "meeting at 2pm").
  - Use "break" only if the user explicitly mentions a break/rest.
  - Otherwise pick the closest semantic fit (study, project, health, plan).
- priority must be one of: critical, high, medium, low
  - "critical" only for explicit urgency words (deadline today, ASAP, urgent, exam tomorrow).
  - Otherwise infer reasonably from context; default to "medium" if unclear.
- estimated_mins: a reasonable integer estimate (5-480) based on the task type.
  If the user gives a duration, use it. Otherwise estimate sensibly
  (e.g. "gym" = 60, "quick call" = 15, "assignment" = 90).
- fixed_start_hour / fixed_start_min: ONLY set these if category is "fixed" AND
  the user gave a specific clock time. Use 24-hour format. Otherwise leave both null.
- tags: short relevant keywords (course codes, project names, people mentioned). Can be empty.
- icon: a single emoji that fits the task. Always provide one.
- deadline_today: true only if the user explicitly implies it must be done today.

Return ONLY valid JSON matching this exact schema, with no explanation or markdown:
{
  "tasks": [
    {
      "title": string,
      "category": "study"|"project"|"health"|"fixed"|"break"|"plan",
      "priority": "critical"|"high"|"medium"|"low",
      "estimated_mins": integer,
      "fixed_start_hour": integer|null,
      "fixed_start_min": integer|null,
      "tags": [string],
      "icon": string,
      "deadline_today": boolean
    }
  ]
}"""


async def extract_tasks_from_transcript(
    transcript: str,
    current_time: str | None = None,
) -> list[RawTaskInput]:
    """
    Calls Groq (llama-3.3-70b) to convert a transcript into structured tasks.
    Raises ValueError on malformed responses so the router returns a clean 502.
    """
    time_context = current_time or datetime.now().isoformat()

    user_message = (
        f"Current date/time: {time_context}\n"
        f"Transcript: \"{transcript}\""
    )

    response = await _get_client().chat.completions.create(
        model=settings.groq_model,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user",   "content": user_message},
        ],
        temperature=0.2,
        # Groq supports response_format json_object on llama-3.3-70b
        response_format={"type": "json_object"},
    )

    raw_content = response.choices[0].message.content

    try:
        parsed = json.loads(raw_content)
        raw_tasks = parsed["tasks"]
    except (json.JSONDecodeError, KeyError, TypeError) as e:
        raise ValueError(f"Groq returned malformed JSON: {e}\nRaw: {raw_content}") from e

    tasks: list[RawTaskInput] = []
    for t in raw_tasks:
        try:
            tasks.append(RawTaskInput(**t))
        except Exception as e:
            print(f"[Extractor] Skipped malformed task: {t} ({e})")
            continue

    if not tasks:
        raise ValueError("Groq returned zero valid tasks — try rephrasing your input")

    return tasks
