import type { Advice, Analysis, Indicator, WeekMetrics } from '../types';
import { fmtDuration } from './dates';
import { rulesSummary } from './rules';

/**
 * IA locale = le modèle Apple Intelligence embarqué (Foundation Models, iOS 26+),
 * appelé via @react-native-ai/apple. Rien ne sort du téléphone.
 * Le module natif est chargé à la demande : s'il manque, l'app reste utilisable
 * et retombe sur le bilan par règles.
 */

type AppleModule = {
  getModelInfo(locale?: string): Promise<Record<string, unknown>>;
  generateText(
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
    options: { temperature?: number; maxTokens?: number },
  ): Promise<{ content: { type: string; text?: string }[] }>;
};

function loadModel(): AppleModule | undefined {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-ai/apple').AppleFoundationModels as AppleModule;
  } catch {
    return undefined;
  }
}

const REASONS: Record<string, string> = {
  deviceNotEligible: 'Appareil non compatible Apple Intelligence (iPhone 15 Pro ou plus récent requis).',
  appleIntelligenceNotEnabled: 'Active Apple Intelligence dans Réglages › Apple Intelligence et Siri.',
  modelNotReady: 'Le modèle se télécharge encore (laisse l’iPhone en Wi-Fi et en charge).',
  systemNotReady: 'Le système prépare le modèle, réessaie plus tard.',
  missingEntitlement: 'Droit manquant pour le modèle local.',
};

export interface AiStatus {
  available: boolean;
  reason?: string;
}

export async function aiStatus(): Promise<AiStatus> {
  const model = loadModel();
  if (!model) return { available: false, reason: 'Module IA absent de ce build.' };
  try {
    const info = await model.getModelInfo('fr-FR');
    const availability = String(info.availability ?? 'unknown');
    if (availability !== 'available') {
      return { available: false, reason: REASONS[availability] ?? `Modèle indisponible (${availability}).` };
    }
    if (info.supportsLocale === false) {
      return { available: false, reason: 'Le modèle ne prend pas en charge le français sur cet appareil.' };
    }
    return { available: true };
  } catch (e) {
    return { available: false, reason: `IA locale indisponible (iOS 26 requis) : ${String(e)}` };
  }
}

const SYSTEM = [
  'Tu es le coach santé personnel de Tim, étudiant en première année de médecine (PASS) avec de longues journées de révision.',
  'Tu reçois des mesures DÉJÀ CALCULÉES à partir de ses données Santé. Utilise uniquement ces chiffres : n’en invente aucun, ne recalcule rien.',
  'Pas de diagnostic médical. Si un signal est inquiétant et durable, suggère d’en parler à un médecin, sans dramatiser.',
  'Style : français, tutoiement, direct et franc (dis-le si c’est mauvais), sans formule creuse ni emoji.',
  'Format : une phrase de bilan, puis 2 à 3 conseils concrets pour ce soir ou demain, chacun sur une ligne qui commence par « • ». 90 mots maximum.',
].join('\n');

/** Les faits envoyés au modèle : courts, chiffrés, sans données brutes. */
export function buildFacts(m: WeekMetrics, indicators: Indicator[], advice: Advice[], sleepTargetH: number): string {
  const lines: string[] = [`Objectif de sommeil : ${sleepTargetH} h par nuit.`];
  for (const i of indicators) {
    if (i.value === '–') continue;
    const verdict = i.level === 'good' ? 'bon' : i.level === 'warn' ? 'à surveiller' : i.level === 'bad' ? 'mauvais' : 'info';
    lines.push(`${i.label} : ${i.value}${i.detail ? ` (${i.detail})` : ''} → ${verdict}.`);
  }
  if (m.todayExerciseMin !== undefined) lines.push(`Activité aujourd’hui : ${Math.round(m.todayExerciseMin)} min.`);
  if (m.workouts7d.length) {
    lines.push(`Séances sur 7 jours : ${m.workouts7d.map((w) => `${w.name} ${fmtDuration(w.minutes)}`).join(', ')}.`);
  }
  lines.push('Pistes déjà identifiées par les règles (reformule-les, garde les heures et les chiffres) :');
  for (const a of advice) lines.push(`- ${a.text}`);
  return lines.join('\n');
}

export async function generateAnalysis(
  m: WeekMetrics,
  indicators: Indicator[],
  advice: Advice[],
  sleepTargetH: number,
  now = new Date(),
): Promise<{ analysis: Analysis; aiError?: string }> {
  const facts = buildFacts(m, indicators, advice, sleepTargetH);
  const base = { date: m.today, createdAt: now.toISOString(), factsKey: facts };
  const fallback = (aiError?: string) => ({
    analysis: { ...base, engine: 'regles' as const, text: rulesSummary(m, indicators, advice) },
    aiError,
  });

  const status = await aiStatus();
  if (!status.available) return fallback(status.reason);

  const model = loadModel()!;
  try {
    const res = await model.generateText(
      [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: facts },
      ],
      { temperature: 0.4, maxTokens: 300 },
    );
    const text = res.content
      .filter((c) => c.type === 'text' && c.text)
      .map((c) => c.text!.trim())
      .join('\n')
      .trim();
    if (!text) return fallback('Réponse vide du modèle.');
    return { analysis: { ...base, engine: 'ia-locale', text } };
  } catch (e) {
    return fallback(`Échec de l’IA locale : ${String(e)}`);
  }
}
