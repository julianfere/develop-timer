# Revelado — cronómetro de revelado B&N

PWA para revelar película blanco y negro desde el celular (iPhone y Android).
Elegís película, revelador, dilución, ISO/EI (push/pull), formato y temperatura;
la app calcula el tiempo y te guía paso a paso con avisos de **cuándo agitar**.

## Funciones
- Catálogo de combinaciones película + revelador, con ajuste por temperatura (base 20 °C).
- **Forzar**: muestra EI de −2 a +3 pasos que la hoja no trae, con tiempo estimado (interpola
  entre las EI de la hoja o extrapola con su pendiente; con un solo dato usa +40 % / −23 % por paso).
  Se marcan como estimados y podés guardarlos en "Mis tiempos" cuando los confirmes.
- Esquemas de agitación: Ilford, Kodak, estándar, semi-stand, stand y continua.
  Pitido, vibración (Android) y flash en pantalla para avisar cuándo agitar, cuándo parar y cuándo vaciar el tanque.
- Pasos configurables: prelavado, revelador, stop, fijador, lavado y humectante.
- **Mis tiempos**: guardá tus propios tiempos (reemplazan a los del catálogo), y exportalos o importalos en JSON.
- **Químicos**: cargá cada químico preparado con su capacidad (rollos), fecha y duración;
  la app muestra cuántos rollos le quedan y avisa cuando se está agotando o vencido.
- **Historial**: al terminar el cronómetro podés registrar el revelado (cantidad de rollos,
  químicos usados y notas); eso descuenta capacidad. Incluye copia de seguridad completa en JSON.
- Botón **Verificar en MDC**: abre Massive Dev Chart con la búsqueda de esa película.
- Modo luz roja, pantalla siempre encendida durante el revelado y funcionamiento sin conexión.
- Si bloqueás el teléfono o cerrás la app, el cronómetro sigue bien porque se calcula con la hora real.

> Los tiempos del catálogo salen de las hojas técnicas oficiales de Ilford, Kodak y Foma
> (más los reveladores Romek PQ7 y PQ9, tomados de Massive Dev Chart porque Romek no publica hoja técnica). Cada tiempo muestra su fuente con un enlace al PDF.

## Publicar en GitHub Pages
1. Subí el repo a GitHub (`git push origin main`).
2. En GitHub, andá a **Settings → Pages**, elegí **Deploy from a branch**, rama `main`, carpeta `/ (root)`.
3. La app queda en `https://<usuario>.github.io/develop-timer/`.

Cuando publiques cambios, subí `VERSION` en `sw.js` para que los teléfonos descarguen la versión nueva.

## Instalar en el celular
- **iPhone (Safari):** Compartir → *Agregar a pantalla de inicio*.
- **Android (Chrome):** menú ⋮ → *Instalar app*.

## Agregar tiempos al catálogo base
Editá `js/data.js`: cada película tiene una tabla `dilución@EI=minutos` por revelador y una fuente en `SOURCES`. El formato está explicado al principio del archivo.

## Probar en local
Necesita un servidor (los módulos ES no funcionan con `file://`):
```
python -m http.server 8000
```
y abrí http://localhost:8000
