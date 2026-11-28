# Avisos de terceros

El código de Hectara se publica bajo licencia MIT (ver [LICENSE](LICENSE)). Este archivo lista las licencias de las librerías que usa y las condiciones de los datos y servicios externos que consulta.

## Librerías

Todas tienen licencias permisivas, compatibles con MIT. Sus textos completos vienen con cada paquete en `node_modules/<paquete>/LICENSE`.

| Paquete | Licencia | Uso |
|---|---|---|
| [Next.js](https://github.com/vercel/next.js) | MIT | Framework web |
| [React](https://github.com/facebook/react) / React DOM | MIT | Interfaz |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) | MIT | Estilos |
| [Clerk](https://github.com/clerk/javascript) (`@clerk/nextjs`, `@clerk/localizations`) | MIT | Inicio de sesión |
| [Vercel Blob](https://github.com/vercel/storage) (`@vercel/blob`) | Apache-2.0 | Datos por usuario |
| [Recharts](https://github.com/recharts/recharts) | MIT | Gráficos |
| [Leaflet](https://github.com/Leaflet/Leaflet) | BSD-2-Clause | Mapa para dibujar el lote |
| [Lucide](https://github.com/lucide-icons/lucide) (`lucide-react`) | ISC | Íconos |
| [ExcelJS](https://github.com/exceljs/exceljs) | MIT | Exportar a Excel |
| [jsPDF](https://github.com/parallax/jsPDF) | MIT | Anexo en PDF |
| [pngjs](https://github.com/pngjs/pngjs) | MIT | Lectura de imágenes satelitales |

## Datos y servicios externos

Hectara no copia ni redistribuye estos datos: los consulta en el momento y muestra la fuente en pantalla.

| Fuente | Qué se usa | Condiciones |
|---|---|---|
| [NASA GIBS](https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api) · HLS (Landsat + Sentinel-2) | Imágenes satelitales e índice verde | Datos abiertos de NASA, sin restricciones de uso; se pide citar la fuente. |
| [Open-Meteo](https://open-meteo.com/) | Clima, lluvia histórica y geocodificación | Datos bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): requieren atribución. La API gratuita es solo para uso no comercial; para uso comercial hace falta un plan pago. |
| [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) | Fondo satelital del mapa al crear un campo | Uso sujeto a los [términos de Esri](https://www.esri.com/en-us/legal/terms/full-master-agreement); requiere atribución: "Esri, Maxar, Earthstar Geographics y la comunidad GIS". Para uso comercial a escala hace falta una cuenta de ArcGIS. |
| [Bolsa de Comercio de Rosario](https://www.bcr.com.ar/) | Pizarra de granos | Información pública de la BCR; se cita la fuente. |
| [BCRA](https://www.bcra.gob.ar/) · API de estadísticas cambiarias | Dólar oficial | API pública del Banco Central; se cita la fuente. |
| IA de Meta (Meta Model API) | Chat y lectura de fotos | Uso sujeto a los términos del servicio de Meta. |

## Marca

El nombre "Hectara" y el logo (`public/marca/`, `src/app/icon.png`, `src/app/favicon.ico`) identifican al proyecto y **no** están cubiertos por la licencia MIT del código. Podés usar el código libremente, pero no la marca para presentar otro producto como si fuera Hectara.
