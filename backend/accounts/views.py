"""Same-origin JSON session endpoints with explicit protection on anonymous writes.

DRF session authentication checks CSRF only for authenticated users. Decorating
dispatch with csrf_protect closes that gap for login and repeat logout, while
preserving DRF's validation/error/schema behavior. Login rotates the token;
the client must bootstrap another masked token before its next unsafe request.
"""

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.utils.translation import gettext_lazy as _
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from drf_spectacular.utils import extend_schema
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import Role, can_edit_shared_hymns, role_for, verified_access
from accounts.security import limit
from accounts.serializers import (
    ChoirPreferenceSerializer,
    CsrfSerializer,
    EmptySerializer,
    ErrorSerializer,
    LoginSerializer,
    UserSerializer,
)
from accounts.services import profile_for
from choirs.access import require_choir


def public_user(user) -> dict:
    """Expose only identity and resolved role; no permissions/password internals."""
    profile = profile_for(user)
    role = role_for(user)
    has_access = verified_access(user)
    return {
        "id": user.pk,
        "username": user.get_username(),
        "role": str(role),
        "email": profile.email,
        "email_verified": bool(profile.verified_at),
        "verification_required": not has_access,
        "can_create_choirs": role == Role.ADMIN or profile.can_create_choirs,
        "can_edit_hymns": can_edit_shared_hymns(user),
        "can_add_hymns": has_access,
        "default_choir_id": profile.default_choir_id,
        "ui_language": profile.ui_language,
    }


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(responses={200: CsrfSerializer})
    def get(self, request):
        """Set the HTTP-only cookie and return its masked same-origin token."""
        return Response({"csrf_token": get_token(request)})


@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        request=LoginSerializer,
        responses={200: UserSerializer, 400: ErrorSerializer, 403: ErrorSerializer},
    )
    def post(self, request):
        """Validate credentials and create a Django session; invalid users stay anonymous."""
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        limit("login-total", "deployment", settings.ACCOUNT_LOGIN_GLOBAL_LIMIT, 900)
        limit("login", serializer.validated_data["username"], settings.ACCOUNT_LOGIN_LIMIT, 900)
        user = authenticate(request=request, **serializer.validated_data)
        if user is None:
            return Response(
                {
                    "detail": _("The username, email or password is incorrect."),
                    "code": "invalid_credentials",
                    "errors": {},
                },
                status=400,
            )
        login(request, user)
        return Response(public_user(user))


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: UserSerializer, 403: ErrorSerializer})
    def get(self, request):
        """Return authenticated identity; never silently turn an expired session into Viewer."""
        return Response(public_user(request.user))

    @extend_schema(request=ChoirPreferenceSerializer, responses={200: UserSerializer})
    def patch(self, request):
        serializer = ChoirPreferenceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = profile_for(request.user)
        changed = []
        if "default_choir_id" in serializer.validated_data:
            choir_id = serializer.validated_data["default_choir_id"]
            profile.default_choir = require_choir(request.user, choir_id) if choir_id else None
            changed.append("default_choir")
        if "ui_language" in serializer.validated_data:
            profile.ui_language = serializer.validated_data["ui_language"]
            changed.append("ui_language")
        profile.save(update_fields=changed)
        return Response(public_user(request.user))


@method_decorator(csrf_protect, name="dispatch")
class LogoutView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        request=EmptySerializer, responses={204: None, 400: ErrorSerializer, 403: ErrorSerializer}
    )
    def post(self, request):
        """Clear the Django session, idempotently, while still requiring a valid CSRF token."""
        serializer = EmptySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        logout(request)
        return Response(status=204)
