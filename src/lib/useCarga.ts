import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Carga datos cada vez que la pantalla toma foco (así se ve lo último al
 * volver de otra pantalla) y cuando cambia `clave`. Devuelve datos, error y
 * una función para recargar.
 */
export function useCarga<T>(cargar: () => Promise<T>, clave = '') {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const vigente = useRef(0);
  const cargarActual = useRef(cargar);

  useEffect(() => {
    cargarActual.current = cargar;
  });

  const recargar = useCallback(async () => {
    const id = ++vigente.current;
    setCargando(true);
    try {
      const d = await cargarActual.current();
      if (id === vigente.current) {
        setDatos(d);
        setError(null);
      }
    } catch (e) {
      if (id === vigente.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (id === vigente.current) setCargando(false);
    }
    // `clave` fuerza una función nueva (y una recarga) cuando cambian los parámetros.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  useFocusEffect(
    useCallback(() => {
      recargar();
    }, [recargar]),
  );

  return { datos, error, cargando, recargar };
}
