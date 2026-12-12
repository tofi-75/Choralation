from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("accounts", "0005_manager_requests")]
    operations = [
        migrations.AddField(
            model_name="accountprofile",
            name="ui_language",
            field=models.CharField(
                max_length=4,
                default="auto",
                choices=[("auto", "Follow device"), ("en", "English"), ("ar", "Arabic")],
            ),
        )
    ]
