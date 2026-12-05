"""Upload sniffing, filename cleaning and storage path safety."""

import pytest

from app.core.errors import ValidationFailed
from app.core.storage import StorageClient
from app.core.uploads import clean_filename, sniff


def test_sniff_recognises_only_allowed_types() -> None:
    assert sniff(b"%PDF-1.7 rest") == "application/pdf"
    assert sniff(b"\xff\xd8\xff\xe0rest") == "image/jpeg"
    assert sniff(b"\x89PNG\r\n\x1a\nrest") == "image/png"
    assert sniff(b"RIFF\x00\x00\x00\x00WEBPrest") == "image/webp"
    assert sniff(b"<svg xmlns='http://www.w3.org/2000/svg'/>") is None
    assert sniff(b"MZ\x90\x00") is None


def test_clean_filename_strips_paths_and_controls() -> None:
    assert clean_filename("../../etc/SK Takmir.pdf") == "SK Takmir.pdf"
    assert clean_filename("C:\\Users\\a\\akta<script>.pdf") == "akta_script_.pdf"
    with pytest.raises(ValidationFailed):
        clean_filename("../..")


def test_storage_refuses_unsafe_locations() -> None:
    client = StorageClient("https://project-ref.supabase.co", None, None)  # type: ignore[arg-type]
    ok = "gallery/0b6f3c3e-5b8a-4c7d-9f0e-1a2b3c4d5e6f.png"
    assert client.public_url("public-media", ok).endswith(f"/object/public/public-media/{ok}")
    for bad in (
        "../secret.png",
        "gallery/x.png",
        "gallery/0b6f3c3e-5b8a-4c7d-9f0e-1a2b3c4d5e6f.svg",
    ):
        with pytest.raises(ValueError, match="unsafe storage location"):
            client.public_url("public-media", bad)
