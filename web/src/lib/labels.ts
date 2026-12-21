export const CATEGORIES: Record<string, { ru: string; es: string }> = {
  signs: { ru: 'Знаки', es: 'Señales' },
  right_of_way: { ru: 'Приоритет', es: 'Prioridad de paso' },
  speed_distance: { ru: 'Скорость и дистанция', es: 'Velocidad y distancia' },
  overtaking: { ru: 'Обгон', es: 'Adelantamiento' },
  parking_maneuvers: { ru: 'Парковка и маневры', es: 'Estacionamiento y maniobras' },
  documents_law: { ru: 'Документы и закон', es: 'Documentación y ley' },
  alcohol_drugs: { ru: 'Алкоголь и вещества', es: 'Alcohol y drogas' },
  health_first_aid: { ru: 'Медицина и первая помощь', es: 'Salud y primeros auxilios' },
  vehicle_safety: { ru: 'Безопасность авто', es: 'Seguridad del vehículo' },
  road_safety_general: { ru: 'Безопасность движения', es: 'Seguridad vial' },
  vulnerable_users: { ru: 'Пешеходы, вело, мото', es: 'Usuarios vulnerables' },
  driving_rules: { ru: 'Правила езды', es: 'Normas de circulación' },
}

export const categoryLabel = (key: string) => CATEGORIES[key]?.ru ?? key

export const sourceLabel = (key: string) => {
  if (key === 'pdf') return 'PDF (460)'
  const m = key.match(/^mandatory-(\d+)$/)
  return m ? `Обязательный билет ${m[1]}` : key
}

export const pct = (correct: number, attempts: number) =>
  attempts > 0 ? Math.round((correct / attempts) * 100) : null
