![Español](banner.es.jpg)

Un complemento DeepSeek Harness que convierte el enlace de un producto o algunas imágenes de productos en un breve vídeo de ventas. La salida es 720P, con 56 idiomas y subtítulos opcionales.

## Cinco modos

|  Modo  |  lo que hace  |  Longitud  |
| --- | --- | --- |
|  cabeza parlante  |  Un presentador sostiene el producto y explica sus puntos de venta, con sincronización de labios nativa.  |  15 a 30 segundos  |
|  Moda  |  Encuadres de moda estilo callejero y primeros planos de materiales, sin narración.  |  6 a 30 segundos  |
|  Rehacer  |  Retoma la escena, la iluminación y el trabajo de cámara de un vídeo de referencia con un nuevo producto y presentador.  |  6-120 segundos  |
|  espectáculo de transición  |  Organiza de 2 a 9 clips existentes en un video con transiciones; no se llama ningún modelo de generación  |  2 a 10 s por clip  |
|  Promoción web  |  Analiza las funciones y el estilo visual de una página web pública, clasifica la fuente y crea un briefing, recopila la captura de pantalla y los recursos de marca, elige 1 de 3 conceptos creativos, redacta un storyboard cronometrado y luego genera un vídeo promocional  |  6 a 30 segundos  |

Los ejemplos terminados de cada modo se encuentran en el escaparate al final de esta página. Coloque el puntero sobre un clip para reproducirlo.

## Instalar

1. Abra la página Complementos en Harness y haga clic en Agregar complemento.
2. Ingrese la dirección del paquete y confirme: `https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`.

El paquete contiene únicamente el código del complemento y su manifiesto; FFmpeg y los componentes de la imagen se descargan para el sistema actual en el primer uso (entre 47 y 66 MB, se verifica la suma de comprobación y se almacenan en caché posteriormente). No se necesita ningún paso manual.

## Instalar desde la línea de comando

Instale la versión más reciente desde la fuente del complemento por nombre de paquete:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## Actualizar

- **En Harness**: abra la página de detalles de este complemento en la página Complementos y haga clic en Actualizar en la sección Versión en la parte inferior.
- **Desde la línea de comando**: ejecute el comando de instalación nuevamente para pasar a la versión más reciente:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

La actualización descarga y verifica el nuevo paquete primero y el complemento sigue funcionando mientras tanto. No vuelva a agregar la misma dirección de paquete para actualizar: algunas versiones de Harness informan que no pueden saber qué paquete instaló el cambio de dependencia. Si ve ese mensaje, elimine este complemento y agréguelo nuevamente, o use el botón Actualizar que se encuentra arriba.

## Usar

1. En el panel de anuncios comerciales de la izquierda, elija el modo, idioma, género del presentador, duración y subtítulos.
2. Proporcione un enlace de producto en la conversación o cargue imágenes de productos y una imagen de referencia del presentador.
3. Antes de cada paso pago (generación de imágenes o videos), el complemento enumera el modelo, el propósito y el costo, y se ejecuta solo después de que usted lo confirme.

El progreso se muestra en el panel Producción a la derecha. El vídeo terminado y su informe de calidad se entregan en la conversación. La música de fondo y los subtítulos están desactivados de forma predeterminada.

## Configuración

Complete los modelos y puntos finales en el panel de anuncios comerciales o escríbalos en el archivo `.env` local (`CLIPFORGE_ENV_FILE` selecciona su ruta). Los nombres de los modelos, los puntos finales y los parámetros son todos personalizables y no están vinculados a un solo proveedor. Las claves permanecen en esta máquina y nunca se envían con el complemento. La interfaz admite 17 idiomas comunes (chino simplificado, chino tradicional, inglés, japonés, coreano, español, francés, alemán, portugués, ruso, italiano, árabe, hindi, tailandés, vietnamita, indonesio y turco), sigue la configuración regional Harness de forma predeterminada y se puede cambiar manualmente en Idioma de la interfaz en el panel. La página de detalles del complemento también sigue el idioma de la interfaz seleccionado.

|  Objetivo  |  Campos del panel/prefijo de entorno  |
| --- | --- |
|  Guiones, revisión, análisis.  |  `llm*` / `CLIPFORGE_LLM_*`  |
|  Traducción de imágenes  |  `CLIPFORGE_TRANSLATION_*`  |
|  Refinamiento de la imagen de referencia  |  `CLIPFORGE_IMAGE_*`  |
|  Video  |  `CLIPFORGE_VIDEO_*`  |

Requisitos: Node 22 o más reciente; Windows x64, macOS (Intel / Apple Silicon), Linux x64 / arm64.
