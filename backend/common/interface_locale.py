"""Select a request locale without letting a different tab's cookie override API headers."""

from types import SimpleNamespace

from django.conf import settings
from django.utils import translation
from django.utils.cache import patch_vary_headers


class InterfaceLocaleMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        explicit = request.GET.get("ui_language") if not request.path.startswith("/api/") else None
        cookie = request.COOKIES.get(settings.LANGUAGE_COOKIE_NAME)
        if explicit in {"en", "ar"}:
            language = explicit
        elif not request.path.startswith("/api/") and cookie in {"en", "ar"}:
            language = cookie
        else:
            # Use Django's standard Accept-Language parsing/quality rules without cookies.
            language = translation.get_language_from_request(
                SimpleNamespace(COOKIES={}, META=request.META)
            )
        request.LANGUAGE_CODE = language
        with translation.override(language):
            response = self.get_response(request)
        response.setdefault("Content-Language", language)
        patch_vary_headers(response, ("Accept-Language", "Cookie"))
        if explicit in {"en", "ar"}:
            response.set_cookie(
                settings.LANGUAGE_COOKIE_NAME, explicit, samesite="Lax", secure=not settings.DEBUG
            )
            response.set_cookie(
                "choralation_language_choice",
                explicit,
                max_age=31536000,
                samesite="Lax",
                secure=not settings.DEBUG,
            )
        return response
