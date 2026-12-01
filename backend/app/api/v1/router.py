from fastapi import APIRouter

from app.api.v1.agents.router import router as agents_router
from app.api.v1.agents.conversations import router as conversations_router
from app.api.v1.approvals.router import router as approvals_router
from app.api.v1.analytics.router import router as analytics_router
from app.api.v1.payments.router import router as payments_router
from app.api.v1.scheduled_payments.router import router as scheduled_payments_router
from app.api.v1.wallet.router import router as wallet_router

# Assemble versioned feature routers without mixing them with authentication-provider routes.
api_v1_router = APIRouter()
api_v1_router.include_router(agents_router)
api_v1_router.include_router(conversations_router)
api_v1_router.include_router(approvals_router)
api_v1_router.include_router(payments_router)
api_v1_router.include_router(analytics_router)
api_v1_router.include_router(scheduled_payments_router)
api_v1_router.include_router(wallet_router)
