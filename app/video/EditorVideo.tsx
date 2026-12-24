"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { descargarBlob } from "../imagen/lib/lienzo";
import { BarraHerramientas } from "./components/BarraHerramientas";
import { BarraVideo } from "./components/BarraVideo";
import { LienzoVideo } from "./components/LienzoVideo";
import { PanelEdicion } from "./components/PanelEdicion";
import { tramoEsCompleto } from "./components/AjusteTramo";
import { useEdicion } from "./components/useEdicion";
import type { EstadoEdicion } from "./components/useEdicion";
import { useExportacion } from "./components/useExportacion";
import { useHistorial } from "./components/useHistorial";
import { useProyectoGuardado } from "./components/useProyectoGuardado";
import { useProyectoArchivo } from "./components/useProyectoArchivo";
import { useMenuVideo } from "./components/useMenuVideo";
import type { MenuVideo } from "./components/useMenuVideo";
import type { ProyectoArchivo } from "./components/useProyectoArchivo";
import type { ProyectoVideo } from "./lib/paquete";
import type { ProyectoGuardado, ProyectoRecuperado } from "./components/useProyectoGuardado";
import type { Historial } from "./components/useHistorial";
import type { Exportacion } from "./components/useExportacion";
import { useGrabacion } from "./components/useGrabacion";
import type { Grabacion } from "./components/useGrabacion";
import { useProcesoVideo } from "./components/useProcesoVideo";
import type { ProcesoVideo } from "./components/useProcesoVideo";
import { useRango } from "./components/useRango";
import type { Rango } from "./components/useRango";
import { usePistasPrevia } from "./components/usePistasPrevia";
import { useTransporte } from "./components/useTransporte";
import type { Transporte } from "./components/useTransporte";
import { HERRAMIENTAS } from "./herramientas/registro";
import type { ContextoHerramienta, DatosHerramienta, IdHerramienta } from "./herramientas/tipos";
import { DESCRIPCION_FORMATOS_VIDEO, formatFileSize, formatTimestamp } from "./lib/archivos";
import type { DatosAnotacion, EstiloDibujo } from "./lib/anotaciones";
import { ajustarCapa, DURACION_CAPA_NUEVA, GROSOR_ANOTACION } from "./lib/capas";
import type { AjusteCapa, Capa, DatosCapa } from "./lib/capas";
import { siguienteId } from "./lib/lista";
import { duracionFinal, resumenCambios } from "./lib/edicion";
import type { AjustePista, Cambio, ClipUnido, Edicion, IdCambio, PistaAudio, Tramo } from "./lib/edicion";

/** Lo que se guarda en el historial: la edición y el tramo marcado. */
interface Instantanea {
  edicion: Edicion;
  inicio: number;
  fin: number;
}

interface EditorVideoProps {
  /** Enlace a la portada, o `null` si no hay a dónde volver. */
  urlVolver: string | null;
}

/** Herramienta que corresponde a una tecla de atajo, si la hay. */
function herramientaPorTecla(tecla: string): DatosHerramienta | undefined {
  const mayuscula: string = tecla.toUpperCase();
  return HERRAMIENTAS.find((herramienta: DatosHerramienta): boolean => herramienta.tecla === mayuscula);
}

/** Indica si el foco está en un campo donde las teclas deben escribir, no actuar como atajos. */
function enCampoDeTexto(destino: EventTarget | null): boolean {
  if (!(destino instanceof HTMLElement)) {
    return false;
  }
  const etiqueta: string = destino.tagName;
  return destino.isContentEditable || etiqueta === "INPUT" || etiqueta === "TEXTAREA" || etiqueta === "SELECT";
}

/** Texto de detalle de la barra superior: «1920 × 1080 · 1:23 · 45 MB». */
function detalleVideo(proceso: ProcesoVideo, transporte: Transporte): string | null {
  if (!proceso.archivo) {
    return null;
  }
  const partes: string[] = [];
  if (transporte.dimensiones) {
    partes.push(`${transporte.dimensiones.ancho} × ${transporte.dimensiones.alto}`);
  }
  if (proceso.duracion > 0) {
    partes.push(formatTimestamp(proceso.duracion));
  }
  partes.push(formatFileSize(proceso.archivo.size));
  return partes.join(" · ");
}

/**
 * Editor de video a pantalla completa con la misma distribución que el editor SVG.
 * Cada herramienta suma un cambio a una sola edición, que la vista previa muestra
 * en vivo y que se exporta en un único paso de FFmpeg.
 */
export function EditorVideo({ urlVolver }: EditorVideoProps): React.JSX.Element {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const proceso: ProcesoVideo = useProcesoVideo({ usaFfmpeg: true, videoRef });
  const rangoBase: Rango = useRango(proceso.url, proceso.duracion);
  const estadoBase: EstadoEdicion = useEdicion(proceso.url, proceso.invalidar);
  const historial: Historial<Instantanea> = useHistorial<Instantanea>(proceso.url);
  const instantanea = (): Instantanea => ({ edicion: estadoBase.edicion, inicio: rangoBase.inicio, fin: rangoBase.fin });
  // Los cambios hechos por el usuario pasan por el historial; `actualizar` (tareas asíncronas) no.
  const estado: EstadoEdicion = {
    ...estadoBase,
    cambiar: (parcial: Partial<Edicion>): void => {
      historial.registrar(instantanea(), `edicion:${Object.keys(parcial).join(",")}`);
      estadoBase.cambiar(parcial);
    },
    restablecer: (id: Exclude<IdCambio, "tramo">): void => {
      historial.registrar(instantanea(), `restablecer:${id}`);
      estadoBase.restablecer(id);
    },
  };
  const [idHerramienta, setIdHerramienta] = useState<IdHerramienta>("recortar");
  const [capaActiva, setCapaActiva] = useState<number | null>(null);
  const siguienteIdCapaRef = useRef<number>(1);
  const [estiloDibujo, setEstiloDibujo] = useState<EstiloDibujo>({
    herramienta: "flecha",
    color: "#ef4444",
    grosor: GROSOR_ANOTACION.medio,
    relleno: false,
  });
  const [dibujando, setDibujando] = useState<boolean>(false);
  const herramienta: DatosHerramienta =
    HERRAMIENTAS.find((datos: DatosHerramienta): boolean => datos.id === idHerramienta) ?? HERRAMIENTAS[0];

  // Un tramo que cubre todo el video equivale a no haber marcado nada.
  const tramo: Tramo | null =
    rangoBase.valido && !tramoEsCompleto(rangoBase, proceso.duracion) ? { inicio: rangoBase.inicio, fin: rangoBase.fin } : null;
  const tramoEfectivo: Tramo = tramo ?? { inicio: 0, fin: proceso.duracion };
  // La vista previa solo reproduce el tramo marcado.
  const transporte: Transporte = useTransporte(videoRef, proceso.fijarDuracion, tramo, estadoBase.edicion.eliminados);
  usePistasPrevia(videoRef, estadoBase.edicion, tramoEfectivo, transporte.reproduciendo);
  // Mover el tramo descarta el resultado anterior, venga de las asas, del panel o de I/O.
  const rango: Rango = {
    ...rangoBase,
    fijar: (inicio: number, fin: number): void => {
      historial.registrar(instantanea(), "tramo");
      rangoBase.fijar(inicio, fin);
      proceso.invalidar();
    },
  };
  // Recargar la página no pierde el trabajo: el proyecto vive en IndexedDB.
  const recuperar = (recuperado: ProyectoRecuperado): void => {
    const clave: string = proceso.cargar(recuperado.archivo);
    estadoBase.restaurar(clave, recuperado.edicion);
    rangoBase.restaurar(clave, recuperado.inicio, recuperado.fin);
    setIdHerramienta(recuperado.herramienta);
  };
  const guardado: ProyectoGuardado = useProyectoGuardado({
    archivo: proceso.archivo,
    edicion: estadoBase.edicion,
    inicio: rangoBase.inicio,
    fin: rangoBase.fin,
    herramienta: idHerramienta,
    onRecuperar: recuperar,
  });
  // Proyecto .vproy en Drive o en el equipo; abrir uno reemplaza el video y la edición actuales.
  const proyectoArchivo: ProyectoArchivo = useProyectoArchivo({
    proyecto: proceso.archivo
      ? { archivo: proceso.archivo, edicion: estadoBase.edicion, inicio: rangoBase.inicio, fin: rangoBase.fin, herramienta: idHerramienta }
      : null,
    onAbrir: (abierto: ProyectoVideo): void => {
      videoRef.current?.pause();
      setCapaActiva(null);
      setDibujando(false);
      recuperar(abierto);
    },
  });
  const cerrar = (): void => {
    guardado.olvidar();
    proceso.limpiar();
  };
  const grabacion: Grabacion = useGrabacion({ onListo: proceso.cargar, onError: proceso.rechazar });
  const exportacion: Exportacion = useExportacion(
    {
      edicion: estado.edicion,
      tramo,
      tramoEfectivo,
      tramoValido: rangoBase.valido,
      dimensiones: transporte.dimensiones,
      alCambiar: proceso.invalidar,
    },
    proceso.archivo?.name ?? null,
  );

  const cambios: Cambio[] = resumenCambios(tramo, estado.edicion);
  const cambiosActivos: ReadonlySet<IdCambio> = new Set<IdCambio>(cambios.map((cambio: Cambio): IdCambio => cambio.id));
  const procesando: boolean = proceso.estado === "procesando";
  // Usar la selección es un solo paso del historial: aplica el cambio y vuelve al video entero.
  const usarSeleccion: ContextoHerramienta["usarSeleccion"] =
    tramo !== null && !procesando
      ? (crear: (seleccion: Tramo, edicion: Edicion) => Partial<Edicion>, tipo: string): void => {
          historial.registrar(instantanea(), tipo);
          estadoBase.cambiar(crear(tramo, estadoBase.edicion));
          rangoBase.fijar(0, proceso.duracion);
          proceso.invalidar();
        }
      : null;
  const eliminarSeleccion: (() => void) | null = usarSeleccion
    ? (): void => usarSeleccion((seleccion: Tramo, edicion: Edicion): Partial<Edicion> => ({ eliminados: [...edicion.eliminados, seleccion] }), "eliminar")
    : null;
  const quitarCapa = (id: number): void => {
    estado.cambiar({ capas: estado.edicion.capas.filter((capa: Capa): boolean => capa.id !== id) });
    if (capaActiva === id) {
      setCapaActiva(null);
    }
  };
  const menuVideo: MenuVideo = useMenuVideo({
    estado,
    rango,
    duracion: proceso.duracion,
    transporte,
    haySeleccion: tramo !== null,
    eliminarSeleccion,
    ocupado: procesando,
    onHerramienta: setIdHerramienta,
    onElegirCapa: (id: number): void => elegirCapa(id),
    onQuitarCapa: quitarCapa,
  });
  const contexto: ContextoHerramienta = {
    estado,
    rango,
    duracion: proceso.duracion,
    leerCabezal: transporte.leerTiempo,
    eliminarSeleccion,
    usarSeleccion,
    buscar: transporte.buscar,
    capaActiva,
    elegirCapa: setCapaActiva,
    anadirCapa: (datos: DatosCapa): number => anadirCapa(datos),
    dibujo: {
      estilo: estiloDibujo,
      activo: dibujando,
      cambiarEstilo: (cambios: Partial<EstiloDibujo>): void => setEstiloDibujo((actual: EstiloDibujo): EstiloDibujo => ({ ...actual, ...cambios })),
      activar: setDibujando,
    },
  };

  function anadirCapa(datos: DatosCapa): number {
    siguienteIdCapaRef.current = siguienteId(estado.edicion.capas, siguienteIdCapaRef.current);
    const id: number = siguienteIdCapaRef.current++;
    const duracion: number = proceso.duracion;
    const crear = (intervalo: Tramo): Capa => ajustarCapa({ ...datos, id, inicio: intervalo.inicio, fin: intervalo.fin } as Capa, {}, duracion);
    if (usarSeleccion) {
      usarSeleccion((seleccion: Tramo, actual: Edicion): Partial<Edicion> => ({ capas: [...actual.capas, crear(seleccion)] }), "capa");
    } else {
      const inicio: number = Math.min(transporte.leerTiempo(), Math.max(0, duracion - DURACION_CAPA_NUEVA));
      estado.cambiar({ capas: [...estado.edicion.capas, crear({ inicio, fin: inicio + DURACION_CAPA_NUEVA })] });
    }
    setCapaActiva(id);
    return id;
  }

  // Elegir una capa en la vista previa o la línea de tiempo abre su panel.
  const elegirCapa = (id: number): void => {
    setCapaActiva(id);
    setIdHerramienta("capas");
  };

  // Mover, redimensionar o cambiar el intervalo de una capa desde la vista previa o su carril.
  const cambiarCapa = (id: number, ajuste: AjusteCapa): void => {
    estado.cambiar({
      capas: estado.edicion.capas.map((capa: Capa): Capa => (capa.id === id ? ajustarCapa(capa, ajuste, proceso.duracion) : capa)),
    });
  };

  const moverClip = (id: number, posicion: number): void => {
    estado.cambiar({
      clips: estado.edicion.clips.map((clip: ClipUnido): ClipUnido => (clip.id === id ? { ...clip, posicion } : clip)),
    });
  };

  // Mover o recortar una pista de audio desde su carril.
  const cambiarPista = (id: number, ajuste: AjustePista): void => {
    estado.cambiar({
      pistasAudio: estado.edicion.pistasAudio.map((pista: PistaAudio): PistaAudio => (pista.id === id ? { ...pista, ...ajuste } : pista)),
    });
  };

  // Mover, estirar, recuperar o marcar zonas borradas desde la línea de tiempo.
  const cambiarEliminados = (eliminados: readonly Tramo[]): void => {
    estado.cambiar({ eliminados });
  };

  const deshacer = (cambio: Cambio): void => {
    if (cambio.id === "tramo") {
      rango.fijar(0, proceso.duracion);
    } else {
      estado.restablecer(cambio.id);
    }
  };

  const aplicarInstantanea = (destino: Instantanea | null): void => {
    if (destino) {
      estadoBase.cambiar(destino.edicion);
      rangoBase.fijar(destino.inicio, destino.fin);
      proceso.invalidar();
    }
  };
  const deshacerPaso = (): void => aplicarInstantanea(historial.deshacer(instantanea()));
  const rehacerPaso = (): void => aplicarInstantanea(historial.rehacer(instantanea()));

  const recibirArchivos = (aceptados: File[], rechazados: number): void => {
    const archivo: File | undefined = aceptados[0];
    if (archivo) {
      proceso.cargar(archivo);
    } else if (rechazados > 0) {
      proceso.rechazar(`Formato no admitido. Usa ${DESCRIPCION_FORMATOS_VIDEO}.`);
    }
  };

  const exportar = (): void => {
    if (!procesando && exportacion.motivoBloqueo === null) {
      videoRef.current?.pause();
      void proceso.procesar(exportacion.procesador, "No se pudo exportar el video. Prueba con otro formato o una calidad más ligera.");
    }
  };

  const descargar = (): void => {
    if (proceso.resultado) {
      descargarBlob(proceso.resultado.blob, proceso.resultado.nombre);
    }
  };

  const alTeclear = useEffectEvent((evento: KeyboardEvent): void => {
    if (enCampoDeTexto(evento.target)) {
      return;
    }
    const tecla: string = evento.key.toLowerCase();
    if ((evento.ctrlKey || evento.metaKey) && !evento.altKey && !procesando && (tecla === "z" || tecla === "y")) {
      evento.preventDefault();
      if (tecla === "y" || evento.shiftKey) {
        rehacerPaso();
      } else {
        deshacerPaso();
      }
      return;
    }
    if (evento.ctrlKey || evento.metaKey || evento.altKey) {
      return;
    }
    if (evento.key === "Escape" && dibujando) {
      setDibujando(false);
      return;
    }
    const hayVideo: boolean = proceso.url !== null && grabacion.estado !== "grabando";
    if (hayVideo && evento.key === " ") {
      if (evento.target instanceof HTMLButtonElement) {
        return;
      }
      evento.preventDefault();
      transporte.alternar();
    } else if (hayVideo && (evento.key === "ArrowLeft" || evento.key === "ArrowRight")) {
      evento.preventDefault();
      transporte.paso(evento.key === "ArrowLeft" ? -1 : 1);
    } else if (hayVideo && !procesando && (evento.key === "Delete" || evento.key === "Backspace") && idHerramienta === "capas" && capaActiva !== null) {
      evento.preventDefault();
      quitarCapa(capaActiva);
    } else if (hayVideo && (evento.key === "Delete" || evento.key === "Backspace") && eliminarSeleccion) {
      evento.preventDefault();
      eliminarSeleccion();
    } else if (hayVideo && !procesando && (evento.key === "i" || evento.key === "I")) {
      rango.fijar(transporte.leerTiempo(), rango.fin);
    } else if (hayVideo && !procesando && (evento.key === "o" || evento.key === "O")) {
      rango.fijar(rango.inicio, transporte.leerTiempo());
    } else if (!procesando) {
      const elegida: DatosHerramienta | undefined = herramientaPorTecla(evento.key);
      if (elegida) {
        setIdHerramienta(elegida.id);
      }
    }
  });

  useEffect(() => {
    const manejar = (evento: KeyboardEvent): void => alTeclear(evento);
    window.addEventListener("keydown", manejar);
    return (): void => window.removeEventListener("keydown", manejar);
  }, []);

  return (
    <div data-app-diseno="" className="flex flex-col bg-background text-zinc-900 lg:h-dvh lg:overflow-hidden dark:text-zinc-100">
      <BarraVideo
        urlVolver={urlVolver}
        nombre={proceso.archivo?.name ?? null}
        detalle={detalleVideo(proceso, transporte)}
        ocupado={procesando}
        hayResultado={proceso.resultado !== null}
        onAbrir={proceso.cargar}
        onGrabar={grabacion.estado === "inactivo" ? grabacion.iniciar : null}
        onDescargar={descargar}
        onCerrar={cerrar}
        proyecto={{
          guardarEnDrive: (): void => proyectoArchivo.guardar("drive"),
          descargar: (): void => proyectoArchivo.guardar("disco"),
          abrirArchivo: proyectoArchivo.abrirArchivo,
          abrirDeDrive: proyectoArchivo.abrirDeDrive,
        }}
      />
      {proyectoArchivo.elementos}
      {menuVideo.elementos}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <BarraHerramientas
          activa={idHerramienta}
          cambiosActivos={cambiosActivos}
          deshabilitada={procesando}
          onElegir={setIdHerramienta}
        />
        <section
          onContextMenu={proceso.url && grabacion.estado !== "grabando" ? menuVideo.abrir : undefined}
          className="flex h-[70vh] min-w-0 flex-col lg:h-auto lg:min-h-0 lg:flex-1"
        >
          <LienzoVideo
            proceso={proceso}
            videoRef={videoRef}
            transporte={transporte}
            rango={rango}
            edicion={estado.edicion}
            tramo={tramoEfectivo}
            onArchivos={recibirArchivos}
            grabacion={grabacion}
            onMoverClip={moverClip}
            onCambiarPista={cambiarPista}
            onCambiarEliminados={cambiarEliminados}
            capaActiva={capaActiva}
            onElegirCapa={elegirCapa}
            onCambiarCapa={cambiarCapa}
            dibujo={dibujando && idHerramienta === "capas" ? estiloDibujo : null}
            onCrearAnotacion={(datos: DatosAnotacion): void => void anadirCapa(datos)}
          />
        </section>
        <aside className="flex min-h-0 flex-col border-t border-black/[.08] bg-background lg:w-72 lg:shrink-0 lg:border-t-0 lg:border-l dark:border-white/[.1]">
          <PanelEdicion
            herramienta={herramienta}
            contexto={contexto}
            cambios={cambios}
            duracionFinal={duracionFinal(tramoEfectivo, estado.edicion)}
            exportacion={exportacion}
            proceso={proceso}
            avisoGuardado={guardado.aviso}
            onDeshacer={deshacer}
            historial={{
              puedeDeshacer: historial.puedeDeshacer,
              puedeRehacer: historial.puedeRehacer,
              deshacer: deshacerPaso,
              rehacer: rehacerPaso,
            }}
            onExportar={exportar}
            onDescargar={descargar}
          />
        </aside>
      </div>
    </div>
  );
}
