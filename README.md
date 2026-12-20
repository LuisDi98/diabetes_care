# Diabetes Care

Panel de monitoreo de diabetes tipo 1. Muestra el tiempo en rango, el perfil de cada hora (AGP), un mapa de 30 días, patrones que se repiten y un recorrido por cualquier día, lectura por lectura.

**Demo:** https://diabetes-care-forkode.vercel.app

La demo abre con 30 días de un paciente ficticio, así que no hace falta subir nada. Quien tenga un reporte AGP del sensor Linx puede analizarlo con "Analizar mi reporte PDF". El PDF se lee en el navegador con PDF.js y no se envía a ningún servidor.

## Qué incluye

- **Resumen:** anillo de tiempo en rango, barra por rangos (muy bajo, bajo, en rango, alto, muy alto), glucosa media, GMI, variabilidad y tiempo bajo 70.
- **Perfil de cada hora:** mediana y percentiles 5, 25, 75 y 95 de los 30 días, por franjas de 30 minutos.
- **Mapa de 30 días:** cada celda es el promedio de una hora, con el color de su rango. Tocar una celda revive ese día desde esa hora.
- **Revivir un día:** reproduce un día completo en 20 segundos, con la lectura actual, la flecha de tendencia y las comidas.
- **Patrones:** bajas de madrugada, diferencia entre semana y fin de semana, rachas de días bajo 50 % y la tendencia de la última semana.
- **Factor de corrección:** las reglas generales 1500, 1700 y 1800 y puntos para conversar con el médico. Es solo informativo.

## Datos de ejemplo

`scripts/generate-data.mjs` genera `src/data/demo.json` con una semilla fija: 30 días de lecturas cada 5 minutos, con comidas, efecto del amanecer, bajas de madrugada, fines de semana más altos y tres días de enfermedad. Para volver a generarlos:

```bash
npm run data
```

## Stack

Next.js 16 con exportación estática, React 19, TypeScript, Tailwind CSS 4, anime.js para las animaciones y PDF.js para leer el reporte. Se despliega en Vercel.

```bash
npm install
npm run dev
```

## Aviso

Diabetes Care es una herramienta informativa y no da recomendaciones médicas. Cualquier cambio en la dosis de insulina se decide con el médico o el equipo de diabetes.

Hecho por [ForKode](https://forkode.vercel.app).
