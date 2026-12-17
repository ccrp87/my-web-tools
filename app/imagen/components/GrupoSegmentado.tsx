"use client";

export interface OpcionSegmento<T extends string> {
  id: T;
  etiqueta: string;
}

interface GrupoSegmentadoProps<T extends string> {
  etiqueta: string;
  opciones: readonly OpcionSegmento<T>[];
  valor: T;
  onCambio: (valor: T) => void;
  columnas: 2 | 3 | 4;
  deshabilitado?: boolean;
}

const CLASES_COLUMNAS: Readonly<Record<2 | 3 | 4, string>> = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
};

/** Botones excluyentes tipo "pastilla" (formato, proporción...). */
export function GrupoSegmentado<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambio,
  columnas,
  deshabilitado = false,
}: GrupoSegmentadoProps<T>): React.JSX.Element {
  return (
    <div role="group" aria-label={etiqueta} className={`grid gap-1.5 ${CLASES_COLUMNAS[columnas]}`}>
      {opciones.map((opcion: OpcionSegmento<T>) => {
        const activo: boolean = opcion.id === valor;
        return (
          <button
            key={opcion.id}
            type="button"
            aria-pressed={activo}
            disabled={deshabilitado}
            onClick={(): void => onCambio(opcion.id)}
            className={`h-10 rounded-lg border text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              activo
                ? "border-foreground bg-foreground text-background"
                : "border-black/[.1] bg-background text-zinc-700 hover:bg-black/[.04] dark:border-white/[.15] dark:text-zinc-300 dark:hover:bg-white/[.06]"
            }`}
          >
            {opcion.etiqueta}
          </button>
        );
      })}
    </div>
  );
}
