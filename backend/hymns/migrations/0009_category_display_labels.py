from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("hymns", "0008_pdf_encoding")]
    operations = [
        migrations.AddField(
            model_name=model,
            name=f"name_{language}",
            field=models.CharField(max_length=150, null=True, blank=True),
        )
        for model in ("genre", "liturgicalseason", "massplacement", "language", "tag")
        for language in ("en", "ar")
    ]
