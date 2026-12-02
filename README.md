# Proyecto de Finanzas — Evaluador de Reemplazo de Maquinaria

Aplicación web interactiva desarrollada con **HTML5, CSS3 y JavaScript** para evaluar proyectos de inversión y reemplazo de maquinaria, calculando en tiempo real:

- **Inversión Inicial Neta (Año 0):** Costo del activo nuevo (compra + instalación), venta/toma a cuenta o donativo de la máquina usada, valor en libros y efecto fiscal (ISR).
- **Flujos de Efectivo Incrementales:** Estado de resultados proyectado año por año con depreciación incremental en línea recta y valor de desecho incremental.
- **VAN (Valor Actual Neto / VPN):** Descuento de flujos al Costo de Capital con sustituciones paso a paso de la fórmula.
- **TIR (Tasa Interna de Retorno):** Cálculo exacto (bisección + Newton-Raphson), Índice de Rentabilidad (PI), Periodo de Recuperación (Payback simple y descontado) y dictamen ejecutivo automático.

## Estructura del Proyecto

- `index.html` — Estructura semántica de la aplicación.
- `styles.css` — Hoja de estilos responsiva con modo claro/oscuro y formato de impresión PDF.
- `app.js` — Motor matemático financiero, casos precargados (*La Mano de Dios, S.A.* y *El Albañil, S.A.*), gráficas interactivas (Chart.js) y exportación a Excel (`.xlsx`) y `.csv`.

## Ver en línea (GitHub Pages)

Una vez activado GitHub Pages en la rama `main`:
- **URL:** https://angellhs24.github.io/Proyecto-Finanzas/
