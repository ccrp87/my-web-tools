"use client";

import { useEffect, useRef } from "react";
import { dibujarAnotacion } from "../lib/anotaciones";
import type { CajaPx, Marco } from "../lib/anotaciones";
import type { CapaAnotacion } from "../lib/capas";

interface LienzoAnotacionProps {
  capa: CapaAnotacion;
  /** Tamaño del fotograma en la vista previa, en píxeles CSS. */
  marco: Marco;
  /** Caja de la anotación en ese fotograma (la calcula quien la coloca). */
  caja: CajaPx;
}

/** Dibuja una forma o un trazo en un lienzo del tamaño de su caja, con la nitidez de la pantalla. */
export function LienzoAnotacion({ capa, marco, caja }: LienzoAnotacionProps): React.JSX.Element {
  const refLienzo = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const lienzo: HTMLCanvasElement | null = refLienzo.current;
    const dibujo: CanvasRenderingContext2D | null = lienzo?.getContext("2d") ?? null;
    if (!lienzo || !dibujo) {
      return;
    }
    const densidad: number = window.devicePixelRatio || 1;
    lienzo.width = Math.ceil(caja.ancho * densidad);
    lienzo.height = Math.ceil(caja.alto * densidad);
    dibujo.setTransform(densidad, 0, 0, densidad, 0, 0);
    dibujo.clearRect(0, 0, caja.ancho, caja.alto);
    dibujarAnotacion(dibujo, capa, marco, caja);
  }, [capa, marco, caja]);
  return <canvas ref={refLienzo} aria-hidden="true" style={{ width: caja.ancho, height: caja.alto }} className="block" />;
}
