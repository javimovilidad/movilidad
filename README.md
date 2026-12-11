# NORMA VIAL IA

Aplicación React y Tailwind para buscar, comparar, estudiar y citar normativa española de tráfico. El worker sirve los recursos y una API documental. La copia inicial se obtuvo de los servicios oficiales del BOE el 10 de diciembre de 2026.

## Ejecución

Requiere Node.js 22 o superior.

```bash
npm ci
npm run build
npm start
```

La web local se abre en http://localhost:8787. Para activar las explicaciones generadas, configura `OPENAI_API_KEY` en la configuración privada del servidor o en un archivo local `.env` a partir de `.env.example`. `OPENAI_MODEL` permite cambiar el modelo. Sin credenciales, siguen disponibles la búsqueda documental, las guías revisadas, los artículos, el comparador y las demás funciones.

## Fuentes y vigencia

- El índice distingue siete documentos consolidados y dos publicaciones originales de modificación del BOE. Incluye los seis cuerpos normativos solicitados y las reformas de tráfico seleccionadas.
- La búsqueda recupera pasajes por número de artículo, palabras y equivalencias de dominio. Las guías revisadas se muestran cuando coinciden las redacciones citadas. La generación opcional utiliza únicamente pasajes oficiales recuperados por el servidor, incluye algunas disposiciones transitorias relacionadas y rechaza citas que no sean literales en esos pasajes.
- Las fechas de publicación y de vigencia de cada versión vienen del BOE. Los textos originales y sus disposiciones transitorias se identifican como tales. Se muestra la fecha en que se consultó la fuente. Las tablas se reproducen con sus celdas y el texto se normaliza en espacios.
- **Actualizar desde el BOE** vuelve a consultar metadatos y texto. **Añadir legislación del BOE** admite identificadores BOE-A válidos. Los enlaces institucionales de DGT, EUR-Lex y otras fuentes se abren como referencias externas.
- Si el BOE no responde, se conserva la última copia y se indica cuándo se consultó.

## Datos del navegador

El historial y los favoritos se guardan en el navegador. Los apuntes PDF o TXT y las actualizaciones del índice se guardan en IndexedDB. Los apuntes se buscan por separado y nunca se envían a OpenAI. La importación de PDF requiere texto seleccionable. Los enlaces a artículos conservan el identificador de la disposición y el bloque.

## Publicar en Render

Crea un **Web Service** con Node y conecta un repositorio que contenga estos archivos en la raíz.
Usa `npm ci --include=dev && npm run build` para compilar y `npm start` para iniciar.
El servidor utiliza el puerto `PORT` del proveedor. Para un dominio propio, configúralo en el panel de Render y aplica los registros DNS indicados.
El servidor portátil no incluye el acceso privado de ChatGPT. Configura acceso propio antes de habilitar una clave de API en un servicio público. Los datos locales del navegador son específicos de cada dominio.
