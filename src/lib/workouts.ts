// Noms français des types d'entraînement HealthKit les plus courants.
const NAMES: Record<number, string> = {
  6: 'Basket',
  8: 'Boxe',
  9: 'Escalade',
  11: 'Cross-training',
  13: 'Vélo',
  14: 'Danse',
  16: 'Elliptique',
  20: 'Renforcement',
  24: 'Randonnée',
  28: 'Arts martiaux',
  29: 'Corps et esprit',
  33: 'Récupération',
  35: 'Aviron',
  37: 'Course à pied',
  41: 'Football',
  46: 'Natation',
  48: 'Tennis',
  50: 'Musculation',
  52: 'Marche',
  57: 'Yoga',
  59: 'Gainage',
  62: 'Souplesse',
  63: 'HIIT',
  64: 'Corde à sauter',
  66: 'Pilates',
  73: 'Cardio',
  80: 'Retour au calme',
};

export function workoutName(type: number): string {
  return NAMES[type] ?? 'Entraînement';
}
