# Entrevistas inventadas

Una por tipo de demanda, para pasarla por la app como lo haría un abogado: se sube la grabación, se transcribe, se confirma lo que entendió, se contestan las preguntas y se baja el Word. Todo es inventado: personas, empresas, fechas y montos. Nunca usar acá un caso real.

Cada archivo tiene tres partes:

- **Entrevista**: `A:` es el abogado y `C:`, el cliente. Hablan desordenado a propósito y hay datos que no cierran.
- **Si la app pregunta**: lo que contestaría el cliente. Lo que no está acá se contesta «No lo sé».
- **Tiene que salir**: con qué se compara el resultado. Las normas son las que están cargadas en la Biblioteca para Tierra del Fuego.

Todas son de Tierra del Fuego y están pensadas para una consulta del 1/1/2027, en plena feria.

`python3 pruebas/entrevistas/a-audio.py pruebas/entrevistas/despido.md salida.mp3` arma la grabación con dos voces sintéticas (necesita `espeak-ng` y `ffmpeg`).

Cuando un abogado aprueba el resultado de un tipo, se agrega a `REVISADOS` en `src/lib/tipos-revisados.ts` y la app deja de avisar.
