from fastapi import APIRouter, Depends, HTTPException, Request, status

from app import schemas
from app.i18n import msg
from app.config import Settings
from app.security import client_ip, create_access_token, get_current_user, verify_credentials

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=schemas.TokenResponse, summary="Sign in and get a Bearer token")
def login(body: schemas.LoginRequest, request: Request) -> schemas.TokenResponse:
    settings: Settings = request.app.state.settings
    throttle = request.app.state.login_throttle
    client = client_ip(request, settings.client_ip_header)

    throttle.check(client)
    if not verify_credentials(settings, body.username, body.password):
        throttle.fail(client)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=msg("auth.invalid_credentials"),
            headers={"WWW-Authenticate": "Bearer"},
        )
    throttle.reset(client)
    token, expires_in = create_access_token(settings, settings.auth_username)
    return schemas.TokenResponse(access_token=token, expires_in=expires_in)


@router.get("/me", response_model=schemas.MeResponse, summary="Current user (use it to check the token)")
def me(username: str = Depends(get_current_user)) -> schemas.MeResponse:
    return schemas.MeResponse(username=username)
