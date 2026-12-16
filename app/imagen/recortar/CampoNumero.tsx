"use client";

import { useState } from "react";
import type { KeyboardEvent } from "react";

interface CampoNumeroProps {
  etiqueta: string;
  valor: number;
  onConfirmar: (valor: number) => void;
}

/**
 * Campo numérico que solo aplica el valor al salir o pulsar Enter, para poder
 * escribir "400" sin que "4" se corrija al mínimo a mitad de camino.
 * El padre debe pasar `key={valor}` para que un cambio externo reinicie el borrador.
 */
export function CampoNumero({ etiqueta, valor, onConfirmar }: CampoNumeroProps): React.JSX.Element {
  const [borrador, setBorrador] = useState<string>(String(valor));

  const confirmar = (): void => {
    const numero: number = Number.parseInt(borrador, 10);
    if (Number.isFinite(numero) && numero > 0 && numero !== valor) {
      onConfirmar(numero);
    } else {
      setBorrador(String(valor));
    }
  };

  return (
    <label className="flex flex-col gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
      {etiqueta}
      <input
        type="number"
        inputMode="numeric"
        min={1}
        value={borrador}
        onChange={(evento): void => setBorrador(evento.target.value)}
        onBlur={confirmar}
        onKeyDown={(evento: KeyboardEvent<HTMLInputElement>): void => {
          if (evento.key === "Enter") {
            confirmar();
          }
        }}
        className="h-11 w-full rounded-lg border border-black/[.1] bg-background px-3 text-[15px] font-medium text-black dark:border-white/[.15] dark:text-zinc-50"
      />
    </label>
  );
}
