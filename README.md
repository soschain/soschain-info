# SOSChain.info

Web pública estática bilingüe para explicar SOSChain, los casos de uso de emergencia y la aportación de señales aisladas para salud pública. El inglés es el idioma predeterminado; el navegador abre español para las variantes `es-*`, y la elección manual queda guardada.

Las reglas de alcance, pruebas y publicación están enlazadas desde
[`docs/RULES_INDEX.md`](docs/RULES_INDEX.md).

## Vista local

```bash
npm run serve
```

Abrir `http://localhost:8090`.

La presentación informativa está en `http://localhost:8090/presentacion.html`. Tiene fondo blanco y un botón para guardarla como PDF.

El documento informativo está en `http://localhost:8090/diptico.html`. Consta de tres páginas A4 horizontales independientes; cada página puede ampliarse proporcionalmente a A3 horizontal.

La edición inglesa está en `http://localhost:8090/diptico-en.html` y conserva las mismas tres páginas A4 horizontales.

El [histórico de presentaciones](docs/index.html) reúne los PDF en español e inglés por fecha. La presentación visual de diciembre de 2026 tiene doce páginas y el resumen de octubre de 2026 tiene tres.

La página inglesa principal (`/`) y la española (`/es.html`) muestran también una vista previa de las tres páginas del PDF en `#information` y `#informacion`.

### Etiquetas de credenciales poscuánticas

Las vistas de vacunación en [`docs/`](docs/index.html) muestran un código QR cada vez. Los PDF tienen dos páginas de 70 × 80 mm y se imprimen a tamaño real, al 100 %. El QR V27-L conserva sus 665 píxeles a 300 ppp, con un ancho de 56,30 mm incluida la zona blanca y 6,85 mm libres a cada lado de la etiqueta.

El pie de la etiqueta usa el tipo de recurso, la fecha ISO y el código firmado en formato `sistema|código`. Una fecha sin hora conserva su precisión. Una fecha con hora y zona se presenta en UTC con `Z`. Las etiquetas de función profesional usan el código del rol y las de identidad el `did:web` y la numeración de la tarjeta cuando está presente.

Para regenerar el ejemplo firmado de vacunación, instala las dependencias con `npm ci` y ejecuta `npm run build:pqc-labels` con Node 26 y Poppler (`pdfimages` y `pdftoppm`). El generador lee el ejemplo del paquete público `pqc-card-cli`, conserva las imágenes originales y vuelve a verificar la firma de las dos ediciones del PDF.

## Publicación

La publicación por FTPS se realiza siempre con sustitución atómica:

```bash
npm run deploy
```

El script sube y verifica cada archivo con un nombre temporal antes de renombrarlo sobre el archivo público. Nunca se debe subir `index.html` directamente, porque durante una transferencia directa Raiola puede servir su página predeterminada. Para publicar solo archivos concretos: `npm run deploy -- index.html site-shell.css`.

## Pruebas

```bash
npm test
```

La web distingue los reportes estadísticos anónimos de cualquier historia personal o gemelo digital. La persona decide si quiere enviar un reporte voluntario a Fundación UNID o a otra organización participante. Los enlaces de acceso apuntan a los entornos de pruebas de SOSChain Personal y Professional.
