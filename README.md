# Proyecto Final de Finanzas — Evaluador de Reemplazo de Maquinaria

- **Materia:** Finanzas
- **Secuencia:** 5CM52
- **Trabajo:** Proyecto Final de Finanzas

## Integrantes del Equipo

- Cuellar Duran Luis Abelardo
- Hernández Santillán Luis Ángel
- Nava Velázquez Kiara
- Palacios Herrera Sebastian
- Vazquez Velazquez Camila Nicol

---

## Descripción

Aplicación web interactiva desarrollada con **HTML5, CSS3 y JavaScript** para evaluar proyectos de inversión y reemplazo de maquinaria en tiempo real, compatible al 100% con **GitHub Pages**.

## Cálculos Financieros Incluidos

- **Inversión Inicial Neta (Año 0):** Compra + instalación, venta/toma a cuenta o donativo de máquina usada, valor contable en libros y efecto fiscal (ISR).
- **Flujos de Efectivo Incrementales:** Proyección anual detallada con depreciación incremental en línea recta y valor de desecho incremental.
- **VAN (Valor Actual Neto / VPN):** Descuento de flujos al Costo de Capital con sustituciones paso a paso de la fórmula.
- **TIR (Tasa Interna de Retorno):** Cálculo numérico exacto, Índice de Rentabilidad (PI), Periodo de Recuperación (Payback simple y descontado) y dictamen ejecutivo.

## Formas de Cargar Datos (Funciona en GitHub Pages)

1. **Plantilla Excel Instantánea (Sin API Key):** Descarga el archivo desde el botón **Plantilla Excel**, llena tus datos y arrástralo a la página para cargar todo en 1 segundo. *(Incluso cualquier archivo exportado desde la app puede volver a subirse para editarse).*
2. **Escáner con IA (Fotos, Word `.docx`, Excel libre `.xlsx`, `.txt` y `.pdf`):** Configura una sola vez tu API Key gratuita de [Google AI Studio](https://aistudio.google.com/apikey) en el botón **Configurar IA** (se guarda únicamente en el `localStorage` de tu navegador y nunca se expone en GitHub).
3. **Captura / Edición Manual en Tiempo Real** y guardado en **Historial Local**.

## Estructura del Repositorio

- `index.html` — Estructura semántica HTML5.
- `styles.css` — Hoja de estilos CSS3 responsiva, modo claro/oscuro y vista de impresión PDF.
- `app.js` — Motor financiero, importador de documentos/fotos, gráficas (Chart.js) y exportación a Excel (`.xlsx`) y `.csv`.

## Enlace en GitHub Pages

- `https://angellhs24.github.io/Proyecto-Finanzas/`
