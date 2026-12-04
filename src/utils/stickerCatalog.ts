import stickerEntregaImg from '../assets/images/sticker_entrega_cancha_1796274850304.jpg';
import stickerEspirituImg from '../assets/images/sticker_espiritu_equipo_1796274850888.jpg';
import stickerMetasImg from '../assets/images/sticker_esfuerzo_metas_1796274849425.jpg';
import stickerMentalidadImg from '../assets/images/sticker_mentalidad_fuerte_1796274850965.jpg';
import stickerParticipativoImg from '../assets/images/sticker_participativo_1796274849841.jpg';
import stickerRachaImg from '../assets/images/sticker_racha_imparable_1796274850503.jpg';
import type {
  AtletaStickerEstado,
  DiarioEntrada,
  LogroStickerId,
  Meta,
  ReaccionItem,
  ReconocimientoSticker,
  RespuestaHilo,
  StickerCatalogoItem,
} from '../types/volleymind';
import { calcularRachaDiario } from './volleyballHelpers';

export const STICKER_CATALOGO: StickerCatalogoItem[] = [
  {
    id: 'participativo',
    titulo: 'El Más Participativo',
    subtitulo: 'Voz del equipo',
    criterio:
      'Suma 5 participaciones positivas entre respuestas en el tablón/feedback y reacciones en el club.',
    imageSrc: stickerParticipativoImg,
    imageAlt:
      'Parche deportivo bordado con megáfono y balón de voleibol sobre la red',
    exclusivoEntrenador: false,
  },
  {
    id: 'esfuerzo_metas',
    titulo: 'Esfuerzo en Metas',
    subtitulo: 'Cazador de objetivos',
    criterio:
      'Completa 1 meta marcada como Lograda por tu coach o alcanza 2 metas con autoevaluación ≥ 4/5 y feedback.',
    imageSrc: stickerMetasImg,
    imageAlt:
      'Parche deportivo bordado con balón de voleibol al centro de una diana sobre la red',
    exclusivoEntrenador: false,
  },
  {
    id: 'racha_imparable',
    titulo: 'Racha Imparable',
    subtitulo: 'Constancia en bitácora',
    criterio:
      'Registra 3 días seguidos en tu diario deportivo o acumula 5 sesiones registradas en total.',
    imageSrc: stickerRachaImg,
    imageAlt:
      'Parche deportivo bordado con balón de voleibol veloz y estela carmesí',
    exclusivoEntrenador: false,
  },
  {
    id: 'entrega_cancha',
    titulo: 'Entrega en Cancha',
    subtitulo: 'Máximo empuje',
    criterio:
      'Registra 3 sesiones con esfuerzo RPE ≥ 7/10 cumpliendo tu meta de proceso.',
    imageSrc: stickerEntregaImg,
    imageAlt:
      'Parche deportivo bordado con remate potente sobre la cinta de la red',
    exclusivoEntrenador: false,
  },
  {
    id: 'espiritu_equipo',
    titulo: 'Espíritu de Equipo',
    subtitulo: 'Mención del Entrenador',
    criterio:
      'Reconocimiento especial otorgado por el Entrenador en Jefe por compañerismo, actitud y apoyo grupal.',
    imageSrc: stickerEspirituImg,
    imageAlt:
      'Parche deportivo bordado con manos unidas en equipo sobre balón y red',
    exclusivoEntrenador: true,
  },
  {
    id: 'mentalidad_fuerte',
    titulo: 'Mentalidad Fuerte',
    subtitulo: 'Temple competitivo',
    criterio:
      'Completa 4 sesiones en una semana o mantén tu cumplimiento tras un entrenamiento con ánimo bajo.',
    imageSrc: stickerMentalidadImg,
    imageAlt:
      'Parche deportivo bordado con balón alado dentro de un escudo atlético',
    exclusivoEntrenador: false,
  },
];

export function buildReconocimientoStickerId(
  logroId: LogroStickerId,
  atletaId: string
): string {
  return `${logroId}_${atletaId}`;
}

export function evaluateAtletaStickers(params: {
  atletaId: string;
  metas: Meta[];
  diario: DiarioEntrada[];
  reacciones: ReaccionItem[];
  respuestasHilo: RespuestaHilo[];
  reconocimientos: ReconocimientoSticker[];
}): AtletaStickerEstado[] {
  const {
    atletaId,
    metas,
    diario,
    reacciones,
    respuestasHilo,
    reconocimientos,
  } = params;

  const atletaMetas = metas.filter((m) => m.atleta_id === atletaId);
  const atletaDiario = diario.filter((d) => d.atleta_id === atletaId);
  const atletaReconocimientos = reconocimientos.filter(
    (r) => r.atleta_id === atletaId
  );

  const coachByLogro = new Map<LogroStickerId, ReconocimientoSticker>();
  for (const rec of atletaReconocimientos) {
    coachByLogro.set(rec.logro_id, rec);
  }

  // 1. El Más Participativo
  const repliesCount = respuestasHilo.filter(
    (r) => r.autor_id === atletaId
  ).length;
  const positiveReactionsCount = reacciones.filter(
    (r) => r.autor_id === atletaId && r.reaccion !== 'dislike'
  ).length;
  const totalParticipaciones = repliesCount + positiveReactionsCount;

  // 2. Esfuerzo en Metas
  const metasLogradas = atletaMetas.filter(
    (m) => m.estado_entrenador === 'Lograda'
  ).length;
  const metasConEsfuerzo = atletaMetas.filter(
    (m) =>
      m.autoevaluacion_atleta >= 4 && m.feedback_entrenador.trim().length > 0
  ).length;

  // 3. Racha Imparable
  const rachaInfo = calcularRachaDiario(atletaDiario);
  const rachaOk = rachaInfo.rachaDias >= 3 || rachaInfo.totalSesiones >= 5;

  // 4. Entrega en Cancha
  const entregaSessions = atletaDiario.filter(
    (d) => d.esfuerzo_percibido_rpe >= 7 && d.cumplio_meta_proceso === 'Sí'
  ).length;

  // 6. Mentalidad Fuerte
  const sortedChronological = [...atletaDiario].sort((a, b) =>
    a.fecha.localeCompare(b.fecha)
  );
  let sawLowMood = false;
  let recoveredWithCommitment = false;
  for (const entry of sortedChronological) {
    if (sawLowMood && entry.cumplio_meta_proceso === 'Sí') {
      recoveredWithCommitment = true;
      break;
    }
    if (entry.estado_animo <= 2) {
      sawLowMood = true;
    }
  }
  const mentalidadOk =
    rachaInfo.sesionesSemana >= 4 || recoveredWithCommitment;

  const latestDiarioDate = [...atletaDiario].sort((a, b) =>
    b.fecha.localeCompare(a.fecha)
  )[0]?.fecha;

  return STICKER_CATALOGO.map((catalogo) => {
    const coachRec = coachByLogro.get(catalogo.id);
    const desbloqueadoPorEntrenador = Boolean(coachRec);
    let desbloqueadoAutomatico = false;
    let progresoActual = 0;
    let progresoMeta = 1;
    let progresoTexto = '';
    let autoDate: string | undefined;

    switch (catalogo.id) {
      case 'participativo': {
        progresoMeta = 5;
        progresoActual = Math.min(5, totalParticipaciones);
        desbloqueadoAutomatico = totalParticipaciones >= 5;
        progresoTexto = desbloqueadoAutomatico
          ? `${totalParticipaciones} participaciones en el club`
          : `${progresoActual} / 5 participaciones`;
        break;
      }
      case 'esfuerzo_metas': {
        if (metasLogradas >= 1) {
          desbloqueadoAutomatico = true;
          progresoActual = 1;
          progresoMeta = 1;
          progresoTexto = `${metasLogradas} ${
            metasLogradas === 1 ? 'meta lograda' : 'metas logradas'
          }`;
          autoDate = atletaMetas.find(
            (m) => m.estado_entrenador === 'Lograda'
          )?.fecha_evaluacion;
        } else {
          progresoMeta = 2;
          progresoActual = Math.min(2, metasConEsfuerzo);
          desbloqueadoAutomatico = metasConEsfuerzo >= 2;
          progresoTexto = desbloqueadoAutomatico
            ? `${metasConEsfuerzo} metas con avance destacado`
            : `${progresoActual} / 2 metas con avance ≥ 4/5`;
        }
        break;
      }
      case 'racha_imparable': {
        desbloqueadoAutomatico = rachaOk;
        if (rachaInfo.rachaDias >= 3) {
          progresoActual = 3;
          progresoMeta = 3;
          progresoTexto = `Racha de ${rachaInfo.rachaDias} días seguidos`;
          autoDate = latestDiarioDate;
        } else if (rachaInfo.totalSesiones >= 5) {
          progresoActual = 5;
          progresoMeta = 5;
          progresoTexto = `${rachaInfo.totalSesiones} sesiones acumuladas`;
          autoDate = latestDiarioDate;
        } else {
          progresoActual = Math.min(3, rachaInfo.rachaDias);
          progresoMeta = 3;
          progresoTexto = `${rachaInfo.rachaDias} / 3 días seguidos (${rachaInfo.totalSesiones}/5 sesiones)`;
        }
        break;
      }
      case 'entrega_cancha': {
        progresoMeta = 3;
        progresoActual = Math.min(3, entregaSessions);
        desbloqueadoAutomatico = entregaSessions >= 3;
        progresoTexto = desbloqueadoAutomatico
          ? `${entregaSessions} sesiones de alta entrega`
          : `${progresoActual} / 3 sesiones RPE ≥ 7`;
        if (desbloqueadoAutomatico) {
          autoDate = latestDiarioDate;
        }
        break;
      }
      case 'espiritu_equipo': {
        progresoMeta = 1;
        progresoActual = desbloqueadoPorEntrenador ? 1 : 0;
        desbloqueadoAutomatico = false;
        progresoTexto = desbloqueadoPorEntrenador
          ? 'Otorgado por el Entrenador en Jefe'
          : 'Mención especial del Entrenador en Jefe';
        break;
      }
      case 'mentalidad_fuerte': {
        desbloqueadoAutomatico = mentalidadOk;
        progresoMeta = 4;
        progresoActual = mentalidadOk
          ? 4
          : Math.min(4, rachaInfo.sesionesSemana);
        progresoTexto = recoveredWithCommitment
          ? 'Superación y cumplimiento tras día difícil'
          : rachaInfo.sesionesSemana >= 4
            ? `${rachaInfo.sesionesSemana} sesiones esta semana`
            : `${rachaInfo.sesionesSemana} / 4 sesiones esta semana`;
        if (desbloqueadoAutomatico) {
          autoDate = latestDiarioDate;
        }
        break;
      }
    }

    const desbloqueado = desbloqueadoAutomatico || desbloqueadoPorEntrenador;

    return {
      catalogo,
      desbloqueado,
      desbloqueadoAutomatico,
      desbloqueadoPorEntrenador,
      progresoActual,
      progresoMeta,
      progresoTexto,
      reconocimientoCoach: coachRec,
      fechaObtenido: coachRec?.fecha_otorgado ?? autoDate,
    };
  });
}
