# VBT Perfil

Aplicación web instalable para hacer perfiles carga-velocidad (VBT). Funciona sin internet y guarda los datos en el dispositivo. Si se conecta Google Drive, hace una copia en la cuenta del usuario.

Este repositorio contiene solo la aplicación, sin datos de deportistas.

## Exportar

«Exportar» abre una ventana para elegir pruebas sueltas, de varios deportistas o de un grupo entero, y las saca en PDF, en Excel o en CSV. El CSV se añade en otro dispositivo desde Historial › «Añadir datos de otro archivo», y nunca junta dos fichas con el mismo nombre sin preguntar.

Para compartir todos los datos o llevarlos a otro dispositivo está «Descargar los datos en un CSV», en Historial: se eligen grupos, deportistas y fechas (`openShare`, `shText`), y la otra persona solo sube ese archivo en su aplicación (`readCsv`). Lleva fichas, pesos, pruebas de fuerza y saltos. La columna «Registro» dice qué es cada fila; sin ella, todas son cargas, como en el CSV de «Exportar». VBT Perfil lee el mismo archivo y avisa de que no guarda los saltos. Las notas solo van si se marcan. El color y el orden de los grupos no van.

El código está en `index.html`, entre las funciones de exportar, y es el mismo en VBT Perfil y en Performance Lab, igual que `tests/exportar.test.js` y `tests/compartir.test.js`. Si lo cambias en una, llévalo a la otra.

## Consentimiento

En la ficha de cada deportista se guarda su consentimiento, firmado en la pantalla o en papel (foto o PDF). No es obligatorio. El código está en `index.html` y es el mismo en VBT Perfil y en Performance Lab, igual que `tests/consentimiento.test.js`. Si lo cambias en una, llévalo a la otra.

- **Texto:** quien firmó aceptó su versión. No cambies `cnText1`: para otro texto, crea `cnText2`, añádela a `CNTX` y sube `CN_V`. Una prueba lo comprueba.
- **Datos:** la firma (solo el dibujo) va en la ficha, en `cons`, y se sincroniza con ella. Las fotos y los PDF van aparte (`docs`): en el navegador, en un archivo de Drive por cada uno y, en el `.html` suelto, dentro del propio archivo. En el CSV no va nada de esto.

## Ayuda

El botón «Ayuda» envía un mensaje al autor y muestra la respuesta en la misma aplicación. El código está en `index.html` y es el mismo en VBT Perfil y en Performance Lab, igual que `tests/ayuda.test.js`. Si lo cambias en una, llévalo a la otra. Con `AY_URL` vacía el botón no sale. Lo que se envía está en `ayPay` y se cuenta en `privacidad.html`: nunca incluye deportistas ni pruebas.

Si cambia qué datos se tratan, quién los recibe o cuánto se guardan, actualiza antes `privacidad.html` y su fecha, y pon la misma fecha en `PRIV` (`index.html`): así la aplicación avisa a quien ya la usaba.

## Pruebas automáticas

Comprueban los cálculos del perfil (`compute`), las fichas con el mismo nombre (`twins` y `joinAth`), los cambios entre dispositivos con distinta hora, las copias que se añaden y la exportación en PDF y CSV. Solo hace falta [Node.js](https://nodejs.org) 22 o posterior; no hay que instalar nada más:

```
npm test
```

Las pruebas están en `tests/` y leen las funciones directamente de `index.html`, así que siempre prueban el código real. Las que salen como `todo` son fallos conocidos y pendientes de corregir: se ven en el resultado, pero no hacen que el comando falle.

## Licencia

VBT Perfil © 2026 Manuel Macarro Velo. Publicada con la licencia [Creative Commons Atribución-NoComercial-SinDerivadas 4.0 Internacional (CC BY-NC-ND 4.0)](https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es).

Puedes compartirla citando al autor, sin fines comerciales y sin difundir versiones modificadas. El texto legal completo está en [LICENSE](LICENSE).

**Permiso adicional para preparadores físicos titulados.** Además de lo que permite esa licencia, Manuel Macarro Velo autoriza a los preparadores físicos titulados a usar VBT Perfil en su trabajo con sus deportistas, clientes o equipos, aunque cobren por ese trabajo, y a entregarles los resultados (imágenes, archivos de Excel e informes). Se entiende por titulado quien tiene una titulación oficial en ciencias de la actividad física y del deporte, u otra titulación oficial que le habilite para ese trabajo en su país. Este permiso no autoriza a vender la aplicación, cobrar por el acceso a ella, incluirla en un producto de pago ni difundir versiones modificadas.

Las librerías y tipos de letra incluidos conservan sus propias licencias: ver [TERCEROS.md](TERCEROS.md).
