# Aguinaldo · Consultoría Fiscal y Financiera Gutiérrez

App web con aspecto y movimientos de app nativa de iPhone para que los clientes
del despacho calculen el aguinaldo de sus trabajadores y obtengan un PDF
membretado, listo para firmar. Se comparte con un link (Google Apps Script) y
no hay que instalar nada.

## Qué hace

- **Tres pasos:** «Nuevo cálculo» (nombre del negocio) → «Agregar trabajador»
  → «Descargar PDF». En inicio se ve cuántos días faltan para el 20 de diciembre.
- **Salir y abrir nueva solicitud:** botón al final de cada cálculo y en la
  ventana de «PDF listo». Cierra el cálculo y abre uno nuevo; el anterior queda
  guardado en Inicio (se borra deslizándolo a la izquierda).
- **Por cálculo:** negocio o patrón, RFC (opcional), año y días de aguinaldo
  (mínimo 15, se puede subir).
- **Por trabajador:** nombre, fecha de ingreso y salario con su periodicidad
  (diario, semanal, catorcenal, quincenal o mensual). En «Más datos
  (opcional)»: puesto, faltas y fecha de baja. Avisa si el salario queda por
  debajo del mínimo.
- **Aguinaldo pendiente del año anterior:** si el trabajador entró antes del año
  que se calcula, aparece el interruptor «Aguinaldo pendiente de 2025»
  (**apagado** por defecto). Se enciende solo cuando no se le pagó en diciembre
  y se va a regularizar: suma la parte proporcional de ese año. Opcionalmente
  se anota el salario que tenía entonces.
- **Resultado al instante:** aguinaldo de cada trabajador mientras se captura,
  con el **periodo que se paga** (del ingreso o el 1 de enero al 31 de
  diciembre o la baja), y total general.
- **PDF tamaño carta, fondo blanco:** membrete con el logotipo, 3 trabajadores
  en la primera hoja y 4 en las siguientes, subtotal por hoja, resumen general,
  parte exenta y gravada de ISR, total con importe en letra, notas con
  fundamento legal y líneas de firma. Cada tarjeta indica el periodo que se
  paga y, si hay pendiente del año anterior, el desglose de ambos años (esas
  tarjetas son un poco más altas, así que a veces caben 3 por hoja).
- **PDF en tres idiomas:** en la ventana de «PDF listo» se elige Español,
  English o 中文 y se descarga ese PDF; se puede descargar uno y luego otro.
  Mismo cálculo y diseño; las fechas, el importe con letra y las notas van en
  el idioma elegido, y en inglés y chino una nota aclara que la versión en
  español es la que prevalece. El chino se dibuja con las fuentes chinas del
  teléfono o la computadora (por eso ese PDF pesa más, alrededor de 1.5 MB).
- Gestos de iPhone: hojas que se deslizan, deslizar para borrar con «Deshacer»,
  regresar deslizando desde la orilla, modo oscuro y vibración háptica.

## Privacidad

No hay servidor ni cuentas. Cada cálculo se guarda **solo en el teléfono** de
quien lo captura (almacenamiento local del navegador). Ni el despacho ni otros
clientes pueden verlo.

Consecuencias que conviene explicar al cliente:

- Los datos no se sincronizan entre dispositivos.
- Si borra los datos del navegador o usa modo privado, pierde sus cálculos.
  El PDF sirve de respaldo.

## Cómo se calcula

```
Aguinaldo = salario diario × días de aguinaldo × días laborados ÷ días del año
```

- **Salario diario** (art. 89 LFT): mensual ÷ 30, quincenal ÷ 15,
  catorcenal ÷ 14, semanal ÷ 7.
- **Días laborados:** solo los del año que se paga, de la fecha de ingreso (o
  el 1 de enero) a la fecha de baja (o el 31 de diciembre), contando ambos
  días, menos las faltas. Aunque haya entrado en 2025, el aguinaldo 2026
  cuenta solo 2026. Año de 365 días, o 366 si es bisiesto.
- **Exento de ISR** (art. 93, fr. XIV LISR): hasta 30 UMA por lo que el
  trabajador recibe en el año, incluido lo pendiente del año anterior. En 2026:
  30 × $117.31 = $3,519.30. Lo que excede es gravado.
- **Fecha límite** (art. 87 LFT): antes del 20 de diciembre.

Ejemplo: $10,500 al mes → $350 diarios × 15 días = **$5,250.00**.
Si entró el 15 de junio (200 días laborados): $5,250 × 200 ÷ 365 = **$2,876.71**.

### Aguinaldo pendiente del año anterior

Con el interruptor encendido se suma la parte proporcional del año anterior
con la misma fórmula: del ingreso (o el 1 de enero de ese año) al 31 de
diciembre de ese año. Se usa el salario que se anote para ese año; si se deja
vacío, el actual.

Ejemplo: entró el 1 de octubre de 2025, gana $4,800 a la quincena ($320
diarios) y no recibió aguinaldo en diciembre de 2025.

- Aguinaldo 2026 (1 ene – 31 dic 2026): $320 × 15 = **$4,800.00**
- Pendiente 2025 (1 oct – 31 dic 2025, 92 días): 15 × 92 ÷ 365 = 3.78 días
  de salario × $320 = **$1,209.86**
- Total en diciembre de 2026: **$6,009.86** (exento $3,519.30, gravado
  $2,490.56)

La app no calcula la retención de ISR del gravado; solo separa ambas partes.

## Archivo HTML para abrir en el navegador

[`dist/Aguinaldo-Gutierrez.html`](dist/Aguinaldo-Gutierrez.html) es la app
completa en un solo archivo, con el generador de PDF incluido: se abre con
doble clic en el navegador de una computadora y funciona sin internet. Los
cálculos se guardan en ese navegador. Para que los clientes la usen desde el
celular conviene el link de Google Apps Script.

## Publicar con un link (Google Apps Script)

Todo cabe en un solo archivo: [`apps-script/Code.gs`](apps-script/Code.gs).
La página [`apps-script/publicar.html`](apps-script/publicar.html) trae ese mismo
código con un botón «Copiar código» y estos pasos explicados.

1. Entra a <https://script.google.com> con la cuenta de Google del despacho →
   «Nuevo proyecto».
2. Borra lo que trae `Código.gs` y pega **todo** `Code.gs`.
3. (Opcional) Llena `DESPACHO` al inicio del archivo: teléfono, WhatsApp,
   correo, sitio y ciudad. Salen en la app y al pie del PDF.
4. Guarda. «Implementar» → «Nueva implementación» → tipo «Aplicación web» →
   *Ejecutar como:* **Yo** · *Quién tiene acceso:* **Cualquier usuario** →
   «Implementar».
5. Copia la «URL de la aplicación web» (termina en `/exec`): ese es el link
   para los clientes.

Para cambiar los datos o pegar una versión nueva: guarda y luego
«Implementar» → «Gestionar implementaciones» → editar (lápiz) → Versión
«Nueva versión» → «Implementar». El link no cambia.

Bueno saber:

- El script no usa el correo, el Drive ni otros datos de la cuenta de Google:
  solo entrega la página. Los datos de cada cliente se quedan en su navegador.
- Google puede mostrar arriba un aviso gris («Esta aplicación la creó un
  usuario de Google Apps Script»). Es normal y no afecta a la app.
- El generador de PDF (jsPDF) se descarga de jsDelivr o, si falla, de unpkg,
  verificado con su huella SRI. Se necesita internet para crear el PDF.
- En el iPhone, «Compartir → Agregar a pantalla de inicio» deja un acceso
  directo al link.

Si cambias algo en `js/` o `css/`, vuelve a generar `Code.gs`
(requiere Node 18 o más reciente):

```bash
cd aguinaldo
npm install
npm run build:gas   # escribe Code.gs, publicar.html y dist/Aguinaldo-Gutierrez.html
```

`npm test` avisa si alguno de los tres quedó desactualizado.

## Instalar en el teléfono (versión web propia)

Si además publicas la carpeta en un sitio propio (ver «Publicar en un sitio
web»), se puede instalar como app:

- **iPhone (Safari):** botón Compartir → «Agregar a pantalla de inicio».
- **Android (Chrome):** menú ⋮ → «Instalar app».

Así instalada abre a pantalla completa y funciona sin internet.

## Personalizar

- **Datos de contacto del despacho** (teléfono, WhatsApp, correo, sitio web,
  ciudad): en la versión de Apps Script se escriben en `DESPACHO`, al inicio de
  `Code.gs`; en la versión web, en [`js/config.js`](js/config.js). Aparecen en
  la app y en el pie de cada hoja del PDF. Los campos vacíos no se muestran.
- **Valores de cada año** (en [`js/config.js`](js/config.js)): agrega la UMA
  (la publica INEGI en enero y rige desde el 1 de febrero) y el salario mínimo
  (CONASAMI, rige desde el 1 de enero). Después, vuelve a generar `Code.gs`.

En la versión web, después de publicar cualquier cambio sube `VERSION` en
[`sw.js`](sw.js) (por ejemplo, de `aguinaldo-v1` a `aguinaldo-v2`) para que los
teléfonos que ya la instalaron descarguen la versión nueva.

## Publicar en un sitio web

También es un sitio estático: basta servir la carpeta `aguinaldo/` por HTTPS
(GitHub Pages, Netlify, Cloudflare Pages o el hosting del despacho).

Con GitHub Pages: *Settings → Pages → Deploy from a branch*, elegir la rama y la
carpeta raíz. La app queda en
`https://<usuario>.github.io/<repositorio>/aguinaldo/`.
Ojo: GitHub Pages publica todo el contenido de la rama, no solo esta carpeta.

## Probar en la computadora

Requiere Python 3 (servidor) y Node 18 o más reciente (pruebas).

```bash
cd aguinaldo
npm start    # abre http://localhost:8080
npm test     # pruebas del cálculo y de Code.gs
```

## Logotipo

En [`img/`](img) están las versiones en vector (SVG): horizontal
(`logo-lockup.svg`), apilada (`logo-stacked.svg`) y monograma
(`logo-mark.svg`). Sirven para hojas membretadas, tarjetas o redes sociales.

- Colores: petróleo `#0C3C4F`, cobre `#B87333`, marfil `#F7F3EA`.
- Tipografías: Cormorant Garamond Bold (nombre) e Inter SemiBold (descriptor),
  ambas con licencia libre SIL OFL. El texto ya está convertido a trazos.
- La doble línea cobre bajo el nombre es el doble subrayado contable que cierra
  un total; se repite bajo los importes de la app y del PDF.

## Estructura

| Archivo | Para qué |
| --- | --- |
| `index.html`, `css/app.css` | Página y estilos (claro y oscuro) |
| `js/app.js` | Pantallas y flujo |
| `js/kit.js` | Componentes estilo iOS: navegación, hojas, menús, avisos |
| `js/calc.js` | Motor de cálculo (sin dependencias, con pruebas) |
| `js/pdf.js` | Diseño del PDF |
| `js/pdf-i18n.js` | Textos del PDF en español, inglés y chino |
| `js/store.js` | Guardado local |
| `js/format.js` | Formatos de moneda y fecha |
| `js/config.js` | Datos del despacho y valores oficiales |
| `js/brand.js` | Trazos del logotipo para la app y el PDF |
| `sw.js`, `manifest.webmanifest` | Instalación y uso sin internet |
| `vendor/` | jsPDF 4.2.1 (licencia MIT) |
| `apps-script/` | Versión para Google Apps Script y página para publicarla (generadas) |
| `dist/` | La app en un solo archivo HTML (generada) |
| `tools/` | Generadores de `Code.gs`, `publicar.html` y el HTML |
| `tests/` | Pruebas del cálculo y de los archivos generados |

---

Herramienta informativa. No sustituye la revisión del contador.
