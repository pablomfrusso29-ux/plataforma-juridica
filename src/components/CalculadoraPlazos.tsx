import { useState } from 'react';

import { OrigenDelPlazo } from '@/components/OrigenDelPlazo';
import { SelectorDePlazo, usePlazo } from '@/components/SelectorDePlazo';
import { Columnas, Pantalla, Tarjeta, TextoSuave } from '@/components/ui';
import { regimenesDe } from '@/lib/plazos';

/** Calculadora pública de plazos, sin cuenta: no sube cédulas ni agenda. */
export function CalculadoraPlazos() {
  const [regimenId, setRegimenId] = useState(regimenesDe('tdf')[0].id);
  const plazo = usePlazo(regimenId);
  return (
    <Pantalla
      doble
      titulo="Plazos"
      detalle={<TextoSuave>El cálculo se ve día por día, con la norma de cada paso; el control final del vencimiento es del profesional.</TextoSuave>}>
      <Columnas
        izquierda={
          <Tarjeta style={{ gap: 16 }}>
            <SelectorDePlazo plazo={plazo} onRegimen={setRegimenId} />
          </Tarjeta>
        }
        derecha={
          plazo.resultado ? (
            <OrigenDelPlazo resultado={plazo.resultado} regimen={plazo.regimen} regla={plazo.regla} norma={plazo.norma} />
          ) : (
            <Tarjeta>
              <TextoSuave>Elegí el plazo y la fecha: acá vas a ver el vencimiento, la norma de cada paso y el cálculo día por día.</TextoSuave>
            </Tarjeta>
          )
        }
      />
    </Pantalla>
  );
}
