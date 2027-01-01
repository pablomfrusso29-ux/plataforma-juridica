import { useEffect, useState } from 'react';

import { Contenido } from '@/components/administracion/Contenido';
import { CostoIA } from '@/components/administracion/CostoIA';
import { Errores } from '@/components/administracion/Errores';
import { Facturacion } from '@/components/administracion/Facturacion';
import { Hoy, type Vista } from '@/components/administracion/Hoy';
import { Sistema } from '@/components/administracion/Sistema';
import { TarjetaPanel } from '@/components/administracion/TarjetaPanel';
import { Pestanas } from '@/components/Pestanas';
import { Aviso, Boton, Cargando, Pantalla, TextoSuave } from '@/components/ui';
import { estadoDelRespaldo, ultimoRespaldo, useEsAdministrador, useVePanel } from '@/lib/administracion';
import { diasEntre, fechaDeInstante, hoyISO } from '@/lib/fechas';
import { estadoNovedades } from '@/lib/novedades';
import { fraseEstado, ultimaBusqueda } from '@/lib/novedadesTextos';
import { cargarFallas, cargarResumen, comprobarServicios, FALTA_LA_BASE, type Servicio } from '@/lib/tableroAdmin';
import { useCarga } from '@/lib/useCarga';

/** El tablero es del administrador. Quien solo edita la biblioteca ve las novedades. */
export default function Administracion() {
  const vePanel = useVePanel();
  const administrador = useEsAdministrador();
  if (administrador) return <Tablero />;
  return (
    <Pantalla titulo="Administración">
      {vePanel ? <TarjetaNovedades /> : <Aviso texto="Este panel es solo para quienes administran la app." />}
    </Pantalla>
  );
}

function Tablero() {
  const [vista, setVista] = useState<Vista>('hoy');
  const resumen = useCarga(cargarResumen);
  const fallas = useCarga(cargarFallas);
  const novedades = useCarga(estadoNovedades);
  const respaldo = useCarga(ultimoRespaldo);
  const [servicios, setServicios] = useState<Servicio[] | null>(null);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    let vigente = true;
    comprobarServicios().then((s) => vigente && setServicios(s));
    return () => {
      vigente = false;
    };
  }, [vuelta]);

  // Lo viejo no se muestra como si fuera de ahora: si una parte falla, se dice.
  const ultimo = respaldo.error || (respaldo.cargando && !respaldo.datos) ? undefined : respaldo.datos;
  const r = resumen.datos;
  const abiertas = fallas.datos?.abiertas ?? [];
  return (
    <Pantalla
      titulo="Administración"
      doble
      vista={vista}
      pestanas={
        <Pestanas<Vista>
          items={[
            { id: 'hoy', titulo: 'Hoy' },
            { id: 'errores', titulo: 'Errores', cuenta: abiertas.length },
            { id: 'facturacion', titulo: 'Facturación' },
            { id: 'ia', titulo: 'Costo de IA' },
            { id: 'contenido', titulo: 'Contenido', cuenta: novedades.datos?.nuevas },
            { id: 'sistema', titulo: 'Sistema' },
          ]}
          valor={vista}
          onCambio={setVista}
        />
      }>
      {resumen.error ? (
        <>
          <Aviso texto={resumen.error} />
          {resumen.error === FALTA_LA_BASE ? null : <Boton titulo="Probar de nuevo" variante="secundario" onPress={() => void resumen.recargar()} />}
          <TextoSuave>Las novedades y el respaldo siguen disponibles.</TextoSuave>
          <TarjetaNovedades />
          <TarjetaRespaldo />
        </>
      ) : !r ? (
        <Cargando />
      ) : vista === 'errores' ? (
        <Errores datos={fallas.datos} error={fallas.error} recargar={fallas.recargar} />
      ) : vista === 'facturacion' ? (
        <Facturacion resumen={r} />
      ) : vista === 'ia' ? (
        <CostoIA resumen={r} />
      ) : vista === 'contenido' ? (
        <Contenido resumen={r} novedades={novedades.error ? null : novedades.datos} />
      ) : vista === 'sistema' ? (
        <Sistema
          resumen={r}
          respaldo={ultimo}
          servicios={servicios}
          comprobar={() => {
            setServicios(null);
            setVuelta(vuelta + 1);
          }}
        />
      ) : (
        <>
          {fallas.error ? <Aviso texto={`No se pudieron leer los errores: ${fallas.error}`} /> : null}
          <Hoy resumen={r} abiertas={abiertas} novedades={novedades.datos?.nuevas ?? null} respaldo={ultimo} servicios={servicios} irA={setVista} />
        </>
      )}
    </Pantalla>
  );
}

function TarjetaNovedades() {
  const { datos, error, cargando } = useCarga(estadoNovedades);
  const ultima = datos ? ultimaBusqueda(datos.fuentes) : null;
  return (
    <TarjetaPanel
      titulo="Novedades"
      paraQue="Buscá leyes y fallos nuevos en los sitios oficiales y elegí cuáles agregar."
      estado={
        cargando && !datos
          ? null
          : !datos || error
            ? { texto: 'No se pudieron ver las novedades', tono: 'neutro' }
            : {
                texto: fraseEstado(datos.nuevas, ultima ? diasEntre(fechaDeInstante(ultima), hoyISO()) : null),
                tono: datos.nuevas > 0 ? 'primario' : ultima ? 'ok' : 'neutro',
              }
      }
      icono="novedades"
      href="/administracion/novedades"
    />
  );
}

function TarjetaRespaldo() {
  const { datos, error, cargando } = useCarga(ultimoRespaldo);
  return (
    <TarjetaPanel
      titulo="Respaldo"
      paraQue="Guardá una copia de toda la app en un disco tuyo, cerrada con clave."
      estado={cargando && !datos ? null : error ? { texto: 'No se pudo ver el último respaldo', tono: 'neutro' } : estadoDelRespaldo(datos?.terminado_at ?? null)}
      icono="respaldo"
      href="/administracion/respaldo"
    />
  );
}
