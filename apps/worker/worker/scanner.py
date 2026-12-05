"""ClamAV INSTREAM client. No scanner response is treated as a clean result."""

from __future__ import annotations

import asyncio
import struct


class ScanUnavailable(Exception):
    """ClamAV did not provide a valid scan result."""


class MalwareFound(Exception):
    """ClamAV identified malware in the document."""


async def scan_with_clamav(host: str, port: int, data: bytes) -> None:
    writer: asyncio.StreamWriter | None = None
    try:
        reader, writer = await asyncio.wait_for(asyncio.open_connection(host, port), timeout=10)
        writer.write(b"zINSTREAM\0")
        for offset in range(0, len(data), 64 * 1024):
            chunk = data[offset : offset + 64 * 1024]
            writer.write(struct.pack("!I", len(chunk)))
            writer.write(chunk)
        writer.write(struct.pack("!I", 0))
        await asyncio.wait_for(writer.drain(), timeout=30)
        response = await asyncio.wait_for(reader.readuntil(b"\0"), timeout=60)
        result = response.decode("ascii", errors="replace").strip("\0")
    except (OSError, asyncio.TimeoutError, asyncio.IncompleteReadError) as exc:
        raise ScanUnavailable() from exc
    finally:
        if writer is not None:
            writer.close()
            try:
                await writer.wait_closed()
            except OSError:
                pass
    if result.endswith(": OK"):
        return
    if " FOUND" in result:
        raise MalwareFound()
    raise ScanUnavailable()
