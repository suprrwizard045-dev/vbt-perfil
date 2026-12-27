# VBT Perfil

Aplicación web instalable para hacer perfiles carga-velocidad (VBT). Funciona sin internet y guarda los datos en el dispositivo. Si se conecta Google Drive, hace una copia en la cuenta del usuario.

Este repositorio contiene solo la aplicación, sin datos de deportistas.

## Pruebas automáticas

Comprueban los cálculos del perfil (`compute`), las fichas con el mismo nombre (`twins` y `joinAth`), los cambios entre dispositivos con distinta hora y las copias que se añaden. Solo hace falta [Node.js](https://nodejs.org) 22 o posterior; no hay que instalar nada más:

```
npm test
```

Las pruebas están en `tests/` y leen las funciones directamente de `index.html`, así que siempre prueban el código real. Las que salen como `todo` son fallos conocidos y pendientes de corregir: se ven en el resultado, pero no hacen que el comando falle.

## Licencia

VBT Perfil © 2026 Manuel Macarro Velo. Publicada con la licencia [Creative Commons Atribución-NoComercial-SinDerivadas 4.0 Internacional (CC BY-NC-ND 4.0)](https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es).

Puedes compartirla citando al autor, sin fines comerciales y sin difundir versiones modificadas. El texto legal completo está en [LICENSE](LICENSE). Las librerías y tipos de letra incluidos conservan sus propias licencias: ver [TERCEROS.md](TERCEROS.md).
