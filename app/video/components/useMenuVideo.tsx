"use client";

import { useCallback, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, ReactNode } from "react";
import { MenuContextual } from "../../imagen/components/MenuContextual";
import type { IdHerramienta } from "../herramientas/tipos";
import { ACCEPT_AUDIO, ACCEPT_VIDEO } from "../lib/archivos";
import type { ClipUnido, PistaAudio, Tramo } from "../lib/edicion";
import type { EfectoTramo } from "../lib/efectos";
import { efectoEn, eliminadoEn, gruposMenuVideo, leerObjetivo, segundoEnFranja } from "../lib/menuVideo";
import type { IdAccionVideo, ObjetivoMenu, SituacionMenu } from "../lib/menuVideo";
import { insertarClips, insertarPistas } from "./insercion";
import type { ContadorIds } from "./insercion";
import type { EstadoEdicion } from "./useEdicion";
import type { Rango } from "./useRango";
import type { Transporte } from "./useTransporte";

interface OpcionesMenuVideo {
  estado: EstadoEdicion;
  rango: Rango;
  duracion: number;
  transporte: Transporte;
  /** Hay un tramo marcado con I/O que no cubre todo el video. */
  haySeleccion: boolean;
  eliminarSeleccion: (() => void) | null;
  ocupado: boolean;
  onHerramienta: (id: IdHerramienta) => void;
  /** Elige la capa y abre su panel. */
  onElegirCapa: (id: number) => void;
  onQuitarCapa: (id: number) => void;
}

export interface MenuVideo {
  /** Manejador de `onContextMenu` para la zona del video y la línea de tiempo. */
  abrir: (evento: ReactMouseEvent<HTMLElement>) => void;
  /** Menú abierto y selectores de archivo ocultos. */
  elementos: ReactNode;
}

interface MenuAbierto {
  x: number;
  y: number;
  situacion: SituacionMenu;
}

type TipoInsercion = "clip" | "pista";

/** Campos donde el clic derecho debe dar el menú del navegador (copiar, pegar…). */
function esCampoDeTexto(elemento: Element): boolean {
  return elemento.closest("input, textarea, select, [contenteditable='true']") !== null;
}

/**
 * Menú del clic derecho del editor de video. Actúa sobre lo que hay bajo el
 * cursor (marcado con `data-menu-video`) y, en la línea de tiempo y sus
 * carriles (`data-menu-linea`, «principal» en la pista del video), sobre ese
 * segundo; fuera de ellos, sobre el cabezal.
 */
export function useMenuVideo({
  estado,
  rango,
  duracion,
  transporte,
  haySeleccion,
  eliminarSeleccion,
  ocupado,
  onHerramienta,
  onElegirCapa,
  onQuitarCapa,
}: OpcionesMenuVideo): MenuVideo {
  const [menu, setMenu] = useState<MenuAbierto | null>(null);
  const entradaClipRef = useRef<HTMLInputElement | null>(null);
  const entradaPistaRef = useRef<HTMLInputElement | null>(null);
  // Segundo donde entra lo que se elija en el selector de archivos.
  const posicionRef = useRef<number>(0);
  const idClipRef = useRef<number>(1);
  const idPistaRef = useRef<number>(1);
  const cerrar = useCallback((): void => setMenu(null), []);

  const abrir = (evento: ReactMouseEvent<HTMLElement>): void => {
    const destino: EventTarget = evento.target;
    if (!(destino instanceof Element) || esCampoDeTexto(destino) || duracion <= 0) {
      return;
    }
    evento.preventDefault();
    const franja: Element | null = destino.closest("[data-menu-linea]");
    let segundos: number | null = null;
    if (franja) {
      const caja: DOMRect = franja.getBoundingClientRect();
      segundos = segundoEnFranja(evento.clientX, caja.left, caja.width, duracion);
    }
    const principal: boolean = franja?.getAttribute("data-menu-linea") === "principal";
    let objetivo: ObjetivoMenu | null = leerObjetivo(destino.closest("[data-menu-video]")?.getAttribute("data-menu-video"));
    // En la pista principal, una parte borrada bajo el cursor cuenta aunque se pulse su borde o encima de otra marca.
    if (!objetivo && principal) {
      const indice: number | null = eliminadoEn(estado.edicion.eliminados, segundos);
      objetivo = indice === null ? null : { tipo: "eliminado", indice };
    }
    const efecto: EfectoTramo | null = principal ? efectoEn(estado.edicion.efectosTramo, segundos) : null;
    setMenu({
      x: evento.clientX,
      y: evento.clientY,
      situacion: { objetivo, segundos, haySeleccion, efecto, reproduciendo: transporte.reproduciendo, ocupado },
    });
  };

  const pedirArchivos = (tipo: TipoInsercion, posicion: number): void => {
    posicionRef.current = posicion;
    (tipo === "clip" ? entradaClipRef : entradaPistaRef).current?.click();
  };

  const recibirArchivos = (tipo: TipoInsercion, entrada: HTMLInputElement): void => {
    const archivos: File[] = Array.from(entrada.files ?? []);
    entrada.value = "";
    const contador: ContadorIds = tipo === "clip" ? idClipRef : idPistaRef;
    const cuantos: number =
      tipo === "clip"
        ? insertarClips(estado, archivos, posicionRef.current, contador)
        : insertarPistas(estado, archivos, posicionRef.current, contador);
    if (cuantos > 0) {
      onHerramienta(tipo === "clip" ? "unir" : "pistas");
    }
  };

  const ejecutar = (accion: IdAccionVideo, situacion: SituacionMenu): void => {
    const { objetivo, efecto } = situacion;
    const punto: number = situacion.segundos ?? transporte.leerTiempo();
    const { edicion } = estado;
    switch (accion) {
      case "recuperar":
        if (objetivo?.tipo === "eliminado") {
          estado.cambiar({ eliminados: edicion.eliminados.filter((_: Tramo, indice: number): boolean => indice !== objetivo.indice) });
        }
        break;
      case "quitarEfecto":
        if (efecto) {
          estado.cambiar({ efectosTramo: edicion.efectosTramo.filter((actual: EfectoTramo): boolean => actual.id !== efecto.id) });
        }
        break;
      case "ajustarClip":
        onHerramienta("unir");
        break;
      case "quitarClip":
        if (objetivo?.tipo === "clip") {
          estado.cambiar({ clips: edicion.clips.filter((clip: ClipUnido): boolean => clip.id !== objetivo.id) });
        }
        break;
      case "ajustarPista":
        onHerramienta("pistas");
        break;
      case "quitarPista":
        if (objetivo?.tipo === "pista") {
          estado.cambiar({ pistasAudio: edicion.pistasAudio.filter((pista: PistaAudio): boolean => pista.id !== objetivo.id) });
        }
        break;
      case "editarCapa":
        if (objetivo?.tipo === "capa") {
          onElegirCapa(objetivo.id);
        }
        break;
      case "quitarCapa":
        if (objetivo?.tipo === "capa") {
          onQuitarCapa(objetivo.id);
        }
        break;
      case "entrada":
        rango.fijar(punto, rango.fin);
        break;
      case "salida":
        rango.fijar(rango.inicio, punto);
        break;
      case "borrarSeleccion":
        eliminarSeleccion?.();
        break;
      case "efectoSeleccion":
        onHerramienta("efectos");
        break;
      case "quitarSeleccion":
        rango.fijar(0, duracion);
        break;
      case "insertarClip":
        pedirArchivos("clip", punto);
        break;
      case "insertarPista":
        pedirArchivos("pista", punto);
        break;
      case "reproducir":
        transporte.alternar();
        break;
    }
  };

  const elementos: ReactNode = (
    <>
      {menu && (
        <MenuContextual<IdAccionVideo>
          x={menu.x}
          y={menu.y}
          grupos={gruposMenuVideo(menu.situacion)}
          onElegir={(accion: IdAccionVideo): void => ejecutar(accion, menu.situacion)}
          onCerrar={cerrar}
        />
      )}
      <input
        ref={entradaClipRef}
        type="file"
        accept={ACCEPT_VIDEO}
        multiple
        hidden
        aria-label="Elegir clips para insertar"
        onChange={(evento): void => recibirArchivos("clip", evento.currentTarget)}
      />
      <input
        ref={entradaPistaRef}
        type="file"
        accept={ACCEPT_AUDIO}
        multiple
        hidden
        aria-label="Elegir pistas de audio para insertar"
        onChange={(evento): void => recibirArchivos("pista", evento.currentTarget)}
      />
    </>
  );

  return { abrir, elementos };
}
