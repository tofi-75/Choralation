from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("choirs", "0003_choir_leaders")]

    operations = [
        migrations.AddField(
            model_name="choir",
            name="name_ar",
            field=models.CharField(blank=True, default="", db_default="", max_length=150),
        ),
    ]
