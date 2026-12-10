# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Importação segura de imagens.

- Valida o CONTEÚDO real com Pillow (não confia na extensão).
- Limita tamanho em bytes e em pixels (proteção contra "decompression bombs").
- Re-codifica a imagem, removendo EXIF/GPS e outros metadados (privacidade).
- Guarda uma cópia interna com nome aleatório: o arquivo original do usuário
  nunca é alterado e caminhos externos não ficam persistidos.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import base64
import logging
import shutil
import uuid
from datetime import timedelta
from pathlib import Path
from typing import Any

from PIL import Image, ImageOps, UnidentifiedImageError

from ..config import MAX_IMAGE_BYTES, MAX_IMAGE_PIXELS, ORPHAN_MEDIA_MAX_AGE_HOURS, THUMB_SIZE, Paths
from ..i18n import _
from ..rpc.errors import RpcError, not_found
from ..storage.repositories import MediaRepo
from ..timeutil import to_iso, utcnow

log = logging.getLogger(__name__)

Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP", "BMP", "GIF"}


class MediaService:
    def __init__(self, repo: MediaRepo, paths: Paths) -> None:
        self.repo = repo
        self.paths = paths

    def _file(self, filename: str) -> Path:
        # filename sempre vem do banco (gerado por nós); ainda assim confinamos
        p = (self.paths.media / filename).resolve()
        if p.parent != self.paths.media.resolve():
            raise RpcError("invalid_media", _("Caminho de mídia inválido."))
        return p

    def path_for(self, media_id: str) -> Path:
        row = self.repo.get(media_id)
        if row is None:
            raise not_found(_("Mídia"))
        return self._file(row["filename"])

    def import_file(self, source: str) -> dict[str, Any]:
        src = Path(source)
        try:
            if not src.is_file():
                raise RpcError("invalid_media", _("Arquivo não encontrado."))
            size = src.stat().st_size
        except OSError as exc:
            raise RpcError("invalid_media", _("Não foi possível ler o arquivo.")) from exc
        if size <= 0 or size > MAX_IMAGE_BYTES:
            raise RpcError(
                "invalid_media", _("A imagem deve ter até {mb} MB.", mb=MAX_IMAGE_BYTES // (1024 * 1024))
            )

        try:
            with Image.open(src) as probe:
                probe.verify()
            with Image.open(src) as img:
                if img.format not in ALLOWED_FORMATS:
                    raise RpcError("invalid_media", _("Formato não suportado. Use JPG, PNG, WEBP, BMP ou GIF."))
                img.load()
                img = ImageOps.exif_transpose(img)
                has_alpha = img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info)
                media_id = uuid.uuid4().hex
                if has_alpha:
                    clean = img.convert("RGBA")
                    filename, mime, fmt, kw = f"{media_id}.png", "image/png", "PNG", {"optimize": True}
                else:
                    clean = img.convert("RGB")
                    filename, mime, fmt, kw = f"{media_id}.jpg", "image/jpeg", "JPEG", {"quality": 95}
                width, height = clean.size
                if width < 10 or height < 10 or max(width, height) / min(width, height) > 20:
                    raise RpcError("invalid_media", _("Proporção/dimensões da imagem não aceitas pelo Telegram."))

                dest = self._file(filename)
                # Salvar sem passar exif/icc => metadados removidos
                clean.save(dest, fmt, **kw)

                thumb = clean.copy()
                thumb.thumbnail(THUMB_SIZE)
                thumb.convert("RGB").save(self._file(f"{media_id}.thumb.jpg"), "JPEG", quality=82)
        except RpcError:
            raise
        except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError) as exc:
            log.info("Imagem rejeitada: %s", exc.__class__.__name__)
            raise RpcError("invalid_media", _("O arquivo não é uma imagem válida ou é grande demais.")) from exc

        final_size = dest.stat().st_size
        if final_size > MAX_IMAGE_BYTES:
            dest.unlink(missing_ok=True)
            raise RpcError("invalid_media", _("A imagem ficou grande demais após o processamento."))

        self.repo.insert(media_id, filename, mime, final_size, width, height)
        row = self.repo.get(media_id)
        assert row is not None
        return {**MediaRepo.to_dict(row), "thumb": self.thumb(media_id)}

    def thumb(self, media_id: str) -> str | None:
        row = self.repo.get(media_id)
        if row is None:
            return None
        tp = self._file(f"{row['id']}.thumb.jpg")
        if not tp.exists():
            return None
        return "data:image/jpeg;base64," + base64.b64encode(tp.read_bytes()).decode("ascii")

    def clone(self, media_id: str) -> dict[str, Any]:
        row = self.repo.get(media_id)
        if row is None:
            raise not_found(_("Mídia"))
        new_id = uuid.uuid4().hex
        ext = Path(row["filename"]).suffix
        shutil.copyfile(self._file(row["filename"]), self._file(f"{new_id}{ext}"))
        thumb_src = self._file(f"{row['id']}.thumb.jpg")
        if thumb_src.exists():
            shutil.copyfile(thumb_src, self._file(f"{new_id}.thumb.jpg"))
        self.repo.insert(new_id, f"{new_id}{ext}", row["mime"], row["size"], row["width"], row["height"])
        new_row = self.repo.get(new_id)
        assert new_row is not None
        return {**MediaRepo.to_dict(new_row), "thumb": self.thumb(new_id)}

    def remove_files(self, rows: list[Any]) -> None:
        for row in rows:
            for name in (row["filename"], f"{row['id']}.thumb.jpg"):
                try:
                    self._file(name).unlink(missing_ok=True)
                except (OSError, RpcError):
                    log.warning("Não foi possível remover arquivo de mídia")

    def discard_unattached(self, media_id: str) -> None:
        row = self.repo.get(media_id)
        if row is not None and row["post_id"] is None and row["draft_id"] is None and row["template_id"] is None:
            self.repo.delete(media_id)
            self.remove_files([row])

    def cleanup_orphans(self) -> int:
        limit = to_iso(utcnow() - timedelta(hours=ORPHAN_MEDIA_MAX_AGE_HOURS))
        rows = self.repo.orphans_older_than(limit or "")
        for row in rows:
            self.repo.delete(row["id"])
        self.remove_files(rows)
        return len(rows)
