from django.conf import settings
from django.db import models


class Choir(models.Model):
    name = models.CharField(max_length=150)
    name_ar = models.CharField(max_length=150, blank=True, default="", db_default="")
    description = models.TextField(blank=True, max_length=2000)
    is_public = models.BooleanField(default=False)
    show_member_count = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name", "id"]

    def __str__(self):
        return self.name


class Membership(models.Model):
    choir = models.ForeignKey(Choir, on_delete=models.CASCADE, related_name="memberships")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="choir_memberships"
    )
    role = models.CharField(
        max_length=8,
        choices=[("Member", "Member"), ("Planner", "Planner"), ("Leader", "Choir Leader")],
        default="Member",
    )
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["choir", "user"], name="choir_user_unique")]


class JoinRequest(models.Model):
    choir = models.ForeignKey(Choir, on_delete=models.CASCADE, related_name="join_requests")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    status = models.CharField(
        max_length=10,
        choices=[(s, s) for s in ("pending", "approved", "declined", "cancelled")],
        default="pending",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["choir", "user"], name="choir_request_user_unique")
        ]


class JoinCode(models.Model):
    choir = models.ForeignKey(Choir, on_delete=models.CASCADE, related_name="codes")
    code = models.CharField(max_length=8, unique=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["choir"], condition=models.Q(is_active=True), name="choir_one_active_code"
            )
        ]


class CalendarSettings(models.Model):
    choir = models.OneToOneField(Choir, on_delete=models.CASCADE, related_name="calendar_settings")
    calendar = models.CharField(
        max_length=12, choices=[("maronite", "Maronite"), ("manual", "Manual")], default="maronite"
    )
    time_zone = models.CharField(max_length=64, default="Asia/Beirut")
    version = models.PositiveIntegerField(default=0)


class CalendarOverride(models.Model):
    choir = models.ForeignKey(Choir, on_delete=models.CASCADE, related_name="calendar_overrides")
    date = models.DateField()
    season = models.ForeignKey(
        "hymns.LiturgicalSeason", on_delete=models.PROTECT, related_name="calendar_overrides"
    )

    class Meta:
        ordering = ["date", "id"]
        constraints = [
            models.UniqueConstraint(fields=["choir", "date"], name="choir_calendar_date_unique")
        ]
