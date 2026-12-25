# Casa de los huecos

Una casa inventada para probar una sola pregunta: **¿qué instalación atraviesa qué muro o losa, y tiene su hueco?**
La respuesta buena está en `esperado.json`: se decidió a mano caso a caso y sus milímetros son sumas y restas de las coordenadas de `hacer.py`.

| Fichero | Qué es |
|---|---|
| `HUECO-ARQ-P01.ifc` | Arquitectura: 11 muros (uno de ellos, dos capas en dos elementos), 2 losas, 2 puertas, 1 ventana, 25 aberturas |
| `HUECO-ARQ-P02.ifc` | Lo mismo, con el **Muro B** deslizado 0,20 m en x, a lo largo de sí mismo, con sus 5 huecos |
| `HUECO-EST-P01.ifc` | Estructura: los muros C y D dibujados otra vez y un pilar redondo |
| `HUECO-INS-P01.ifc` | 28 tuberías, 2 conductos, 1 bandeja y 1 tubo de grifo; 2 aislamientos y 2 reservas de hueco |
| `esperado.json` | Todos los pares y aberturas de cada versión, y lo que no debe salir (`never`) |
| `medidas.json` | Caja y volumen que el script quiso dar a cada elemento (para `abrir.mjs`) |
| `hacer.py` | Lo hace todo: `python3 hacer.py` (siempre los mismos bytes) |
| `comprobar.py` | Lee los números de los IFC y rehace las cuentas: `python3 comprobar.py` (0 = bien) |
| `abrir.mjs` | Abre los IFC con web-ifc y mira cajas, volúmenes, cortes y si cada servicio toca macizo: `node abrir.mjs` (unos 20 s) |

El número del nombre de cada elemento es el del caso (`Tubería 03 · hueco justo…`).

## Respuestas

| Caso | P01 | Caso | P01 |
|---|---|---|---|
| 01, 01b, 02, 02b | `made` | 14 va por dentro 1 m | `runs along`, `none` |
| 03 hueco pequeño | `tight` 25 mm | 15 toca | `only touches`, `none` |
| 04 / 04b hueco corrido | `tight` 45 / 75 mm | 16 / 16b a 45° | `made` / `none` |
| 05, 05b sin hueco | `none` | 17 muro doble | ARQ `made`, EST `none` |
| 06 / 07 con reserva | `asked`, basta / faltan 25 mm | 17b muro doble | ARQ `made`, EST `made` |
| 08 tres en un hueco | `made` los tres | 18 / 18b con aislamiento | `tight` 15 mm / `made` |
| 09, 21d, 21e | huecos sin uso | 19 nicho | `none` |
| 10, 10b puerta y ventana | no son huecos para instalaciones | 20 dos capas | exterior `made`, interior `none` |
| 11 por la puerta | `none`, sin tocar el muro | 22 pilar | no sale: no es instalación |
| 12 / 12b losa | `made` / `none` | 13 grifo | `ends inside`, `none` |

**En P02** solo cambia el Muro B: 21a pierde su hueco (`none`), 21b en parte (`tight` 80 mm), 21c lo conserva, 21d gana uno.
Quedan sin uso los huecos 09, 21a y 21e.

## Decisiones que otro podría tomar de otra manera

- **11:** la tubería cabe en el vano, pero es una puerta: `answer` es `none` con `hole` relleno y `solid_crossed: false`. Además cruza la hoja.
- **07:** se queda en `asked`, con `asked.fits: false` y `short_mm: 25`; no es `tight` porque no hay hueco hecho.
- **04b:** el centro del tubo cae fuera del hueco, pero lo pisa: `tight`, no `none`.
- **13, 14, 15:** no atraviesan; su `none` solo dice que ahí no hay hueco, no que falte.
- **19:** `hole` lleva el nicho con `goes_through: false`, y la respuesta es `none`.
- **20:** el sólido del hueco asoma 5 cm en la capa de al lado, como suele pasar; no la corta.

Los tubos son círculos exactos en las cuentas. Hechos de triángulos quedan 2 a 4 mm más delgados: ninguna respuesta depende de menos de 15 mm, salvo la 15, que toca a 0 justo y en triángulos puede quedar a 1 o 2 mm.
