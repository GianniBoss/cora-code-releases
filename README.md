# Cora Code · Releases

Instaladores y notas de versión de Cora Code. Este repositorio no contiene código fuente.

## Descargar

Descarga el instalador de Windows (`Cora.Code.Setup.X.Y.Z.exe`) desde la [última release](https://github.com/GianniBoss/cora-code-releases/releases/latest).

La app de escritorio busca aquí versiones nuevas cada 30 minutos y se actualiza desde Ajustes → Administración → Actualizaciones.

## Publicar

Desde **Actions → Desktop release → Run workflow** se compilan los instaladores para Windows, Mac y Linux y se publica la release. La automatización consulta `GianniBoss/cora-code`, conserva la versión preparada si aún no está publicada y después incrementa automáticamente el parche. Las notas públicas solo incluyen Novedades y Correcciones.

La workflow requiere los secretos `PRIVATE_SOURCE_TOKEN` (Contents read/write solo en el repositorio privado) y `DESKTOP_OAUTH_CLIENT_ID` / `DESKTOP_OAUTH_CLIENT_SECRET` para crear el instalador de escritorio.

Los archivos «Source code» que GitHub añade a cada release solo contienen este README.
