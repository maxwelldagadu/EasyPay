import asyncio
import logging

from app.database.session import SessionLocal
from app.scheduled_payments.service import process_due_schedules

logger = logging.getLogger(__name__)
SCHEDULE_POLL_INTERVAL_SECONDS = 30


async def run_schedule_worker() -> None:
    # Poll persistent due dates so scheduled requests continue to work after process restarts.
    while True:
        try:
            async with SessionLocal() as session:
                await process_due_schedules(session)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Scheduled payment polling failed")
        await asyncio.sleep(SCHEDULE_POLL_INTERVAL_SECONDS)
