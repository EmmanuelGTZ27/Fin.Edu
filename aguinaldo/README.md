# Aguinaldo · Consultoría Fiscal y Financiera Gutiérrez

App web con aspecto y movimientos de app nativa de iPhone para que los clientes
del despacho calculen el aguinaldo de sus trabajadores y obtengan un PDF
membretado, listo para firmar.

## Qué hace

- **Inicio sencillo:** botón «Nuevo cálculo», lista «Mis cálculos» y aviso de
  cuántos días faltan para el 20 de diciembre.
- **Por cálculo:** negocio o patrón, RFC (opcional), ejercicio y días de
  aguinaldo (mínimo 15, se puede subir).
- **Por trabajador:** nombre, puesto, fecha de ingreso, salario y su
  periodicidad (diario, semanal, catorcenal, quincenal o mensual). Opcionales:
  faltas y fecha de baja.
- **Resultado al instante:** aguinaldo de cada trabajador, total general y la
  parte exenta y gravada de ISR.
- **PDF tamaño carta:** membrete con el logotipo, 3 trabajadores en la primera
  hoja y 4 en las siguientes, subtotal por hoja, resumen general, total con
  importe en letra, notas con fundamento legal y líneas de firma.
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
- **Días laborados:** de la fecha de ingreso (o el 1 de enero) a la fecha de
  baja (o el 31 de diciembre), contando ambos días, menos las faltas.
  Año de 365 días, o 366 si es bisiesto.
- **Exento de ISR** (art. 93, fr. XIV LISR): hasta 30 UMA. En 2026:
  30 × $117.31 = $3,519.30. Lo que excede es gravado.
- **Fecha límite** (art. 87 LFT): antes del 20 de diciembre.

Ejemplo: $9,000 al mes → $300 diarios × 15 días = **$4,500.00**.
Si entró el 15 de junio (200 días laborados): $4,500 × 200 ÷ 365 = **$2,465.75**.

La app no calcula la retención de ISR del gravado; solo separa ambas partes.

## Instalar en el teléfono

- **iPhone (Safari):** botón Compartir → «Agregar a pantalla de inicio».
- **Android (Chrome):** menú ⋮ → «Instalar app», o el botón que aparece en la app.

Una vez instalada abre a pantalla completa y funciona sin internet.

## Personalizar

Todo está en [`js/config.js`](js/config.js):

- **Datos de contacto del despacho** (teléfono, WhatsApp, correo, sitio web,
  ciudad). Aparecen en la app y en el pie de cada hoja del PDF. Los campos
  vacíos no se muestran.
- **Valores de cada año:** agrega la UMA (la publica INEGI en enero y rige
  desde el 1 de febrero) y el salario mínimo (CONASAMI, rige desde el 1 de
  enero).

Después de publicar cualquier cambio, sube `VERSION` en [`sw.js`](sw.js)
(por ejemplo, de `aguinaldo-v1` a `aguinaldo-v2`) para que los teléfonos que ya
la instalaron descarguen la versión nueva.

## Publicar

Es un sitio estático: basta servir la carpeta `aguinaldo/` por HTTPS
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
npm test     # pruebas del motor de cálculo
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
| `js/store.js` | Guardado local |
| `js/format.js` | Formatos de moneda y fecha |
| `js/config.js` | Datos del despacho y valores oficiales |
| `js/brand.js` | Trazos del logotipo para la app y el PDF |
| `sw.js`, `manifest.webmanifest` | Instalación y uso sin internet |
| `vendor/` | jsPDF 4.2.1 (licencia MIT) |
| `tests/` | Pruebas del cálculo |

---

Herramienta informativa. No sustituye la revisión del contador.
