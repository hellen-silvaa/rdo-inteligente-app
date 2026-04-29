import * as Location from 'expo-location';

type WeatherPeriod = {
  label: 'manhã' | 'tarde' | 'noite';
  temperatureC: number | null;
  condition: string;
  precipitationProbability: number | null;
  windSpeedKmh: number | null;
};

type WeatherHistoryPoint = {
  timeIso: string;
  temperatureC: number | null;
  condition: string;
  precipitationProbability: number | null;
  windSpeedKmh: number | null;
};

export type WeatherSummary = {
  locationLabel: string;
  latitude: number;
  longitude: number;
  updatedAt: string;
  current: {
    temperatureC: number | null;
    feelsLikeC: number | null;
    condition: string;
    windSpeedKmh: number | null;
    weatherCode: number | null;
    isDay: boolean | null;
  };
  periods: WeatherPeriod[];
  last12Hours: WeatherHistoryPoint[];
  summaryText: string;
};

export type ApproximateCoordinates = {
  latitude: number;
  longitude: number;
  sourceLabel: string;
};

function weatherCodeToText(code: number): string {
  if (code === 0) return 'céu limpo';
  if (code === 1 || code === 2) return 'parcialmente nublado';
  if (code === 3) return 'nublado';
  if (code === 45 || code === 48) return 'nevoeiro';
  if (code >= 51 && code <= 57) return 'chuvisco';
  if (code >= 61 && code <= 67) return 'chuva';
  if (code >= 71 && code <= 77) return 'neve';
  if (code >= 80 && code <= 82) return 'pancadas de chuva';
  if (code >= 85 && code <= 86) return 'pancadas de neve';
  if (code === 95) return 'trovoadas';
  if (code === 96 || code === 99) return 'trovoadas com granizo';
  return 'condição climática não informada';
}

function parseLocalDateTime(isoDate: string, timezone?: string) {
  const date = new Date(isoDate);
  if (!timezone) {
    return date;
  }

  return new Date(
    date.toLocaleString('en-US', {
      timeZone: timezone,
    }),
  );
}

function formatDistance(value: number | null, unit: string) {
  if (value === null || Number.isNaN(value)) {
    return 'não informado';
  }

  return `${Math.round(value)} ${unit}`;
}

function buildLocationLabel(
  city?: string | null,
  region?: string | null,
  country?: string | null,
  fallbackName?: string | null,
) {
  const parts = [city, region, country].filter((part): part is string => Boolean(part && part.trim()));
  if (parts.length > 0) {
    return parts.join(' - ');
  }

  if (fallbackName?.trim()) {
    return fallbackName.trim();
  }

  return null;
}

async function getNativeLocationLabel(latitude: number, longitude: number) {
  try {
    const locations = await Location.reverseGeocodeAsync({ latitude, longitude });
    const place = locations[0];
    if (!place) {
      return null;
    }

    return buildLocationLabel(
      place.city ?? place.district ?? place.subregion ?? null,
      place.region ?? null,
      place.country ?? null,
      place.name ?? null,
    );
  } catch {
    return null;
  }
}

function closestHourlyIndex(hours: string[], targetHour: number, timezone?: string) {
  let bestIndex = 0;
  let smallestDiff = Number.POSITIVE_INFINITY;

  hours.forEach((hourIso, index) => {
    const localDate = parseLocalDateTime(hourIso, timezone);
    const hour = localDate.getHours();
    const diff = Math.abs(hour - targetHour);
    if (diff < smallestDiff) {
      smallestDiff = diff;
      bestIndex = index;
    }
  });

  return bestIndex;
}

async function getLocationLabel(latitude: number, longitude: number) {
  const nativeLabel = await getNativeLocationLabel(latitude, longitude);
  if (nativeLabel) {
    return nativeLabel;
  }

  try {
    const response = await fetch(
      `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${latitude}&longitude=${longitude}&language=pt&count=1`,
    );

    if (!response.ok) {
      throw new Error('Geocoding primário indisponível.');
    }

    const data = (await response.json()) as {
      results?: Array<{
        name?: string;
        admin1?: string;
        admin2?: string;
        admin3?: string;
        country?: string;
      }>;
    };

    const result = data.results?.[0];
    if (!result) {
      throw new Error('Sem resultado no geocoding primário.');
    }

    const label = buildLocationLabel(result.name, result.admin1 ?? result.admin2 ?? result.admin3, result.country) ?? result.name?.trim() ?? null;
    if (!label) {
      throw new Error('Geocoding primário sem label válido.');
    }

    return label;
  } catch {
    try {
      const fallbackResponse = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&accept-language=pt-BR`,
        {
          headers: {
            Accept: 'application/json',
          },
        },
      );

      if (!fallbackResponse.ok) {
        throw new Error('Geocoding secundário indisponível.');
      }

      const fallbackData = (await fallbackResponse.json()) as {
        name?: string;
        display_name?: string;
        address?: {
          city?: string;
          town?: string;
          village?: string;
          municipality?: string;
          county?: string;
          district?: string;
          state?: string;
          country?: string;
        };
      };

      const city =
        fallbackData.address?.city ??
        fallbackData.address?.municipality ??
        fallbackData.address?.town ??
        fallbackData.address?.village ??
        fallbackData.address?.county ??
        fallbackData.address?.district ??
        null;
      const label = buildLocationLabel(city, fallbackData.address?.state, fallbackData.address?.country);

      if (label) {
        return label;
      }

      if (fallbackData.name?.trim()) {
        return fallbackData.name.trim();
      }

      if (fallbackData.display_name?.trim()) {
        return fallbackData.display_name.split(',').slice(0, 2).join(',').trim();
      }
    } catch {
      // fallback final amigável
    }

    return 'Local atual';
  }
}

export async function getApproximateCoordinatesByIp(): Promise<ApproximateCoordinates> {
  try {
    const first = await fetch('https://ipwho.is/');
    if (first.ok) {
      const data = (await first.json()) as {
        success?: boolean;
        latitude?: number;
        longitude?: number;
        city?: string;
        region?: string;
        country?: string;
      };

      if (
        data.success !== false &&
        typeof data.latitude === 'number' &&
        typeof data.longitude === 'number'
      ) {
        const place = [data.city, data.region, data.country].filter(Boolean).join(' - ');
        return {
          latitude: data.latitude,
          longitude: data.longitude,
          sourceLabel: place || 'localização aproximada por IP',
        };
      }
    }
  } catch {
    // tenta próximo provedor
  }

  try {
    const second = await fetch('https://ipapi.co/json/');
    if (!second.ok) {
      throw new Error('Serviço IP secundário indisponível.');
    }

    const contentType = second.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      throw new Error('Serviço IP secundário retornou formato inválido.');
    }

    const fallback = (await second.json()) as {
      latitude?: number;
      longitude?: number;
      city?: string;
      region?: string;
      country_name?: string;
    };

    if (typeof fallback.latitude !== 'number' || typeof fallback.longitude !== 'number') {
      throw new Error('Resposta inválida do serviço de IP geolocation.');
    }

    const place = [fallback.city, fallback.region, fallback.country_name].filter(Boolean).join(' - ');
    return {
      latitude: fallback.latitude,
      longitude: fallback.longitude,
      sourceLabel: place || 'localização aproximada por IP',
    };
  } catch {
    // tenta um terceiro provedor
  }

  const third = await fetch('https://ipinfo.io/json');
  if (!third.ok) {
    throw new Error('Serviço IP terciário indisponível.');
  }

  const data = (await third.json()) as {
    city?: string;
    region?: string;
    country?: string;
    loc?: string;
  };

  const locParts = data.loc?.split(',') ?? [];
  const latitude = Number(locParts[0]);
  const longitude = Number(locParts[1]);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error('Resposta inválida do serviço IP terciário.');
  }

  const place = [data.city, data.region, data.country].filter(Boolean).join(' - ');
  return {
    latitude,
    longitude,
    sourceLabel: place || 'localização aproximada por IP',
  };
}

export async function getWeatherSummary(latitude: number, longitude: number): Promise<WeatherSummary> {
  const response = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m&forecast_days=1&timezone=auto`,
  );

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Falha ao consultar clima (${response.status}): ${details}`);
  }

  const data = (await response.json()) as {
    timezone?: string;
    current?: {
      temperature_2m?: number;
      apparent_temperature?: number;
      weather_code?: number;
      wind_speed_10m?: number;
      is_day?: number;
      time?: string;
    };
    current_weather?: {
      temperature?: number;
      weathercode?: number;
      windspeed?: number;
      time?: string;
    };
    hourly?: {
      time?: string[];
      temperature_2m?: number[];
      weathercode?: number[];
      precipitation_probability?: number[];
      wind_speed_10m?: number[];
    };
  };

  const timezone = data.timezone;
  const hourlyTimes = data.hourly?.time ?? [];
  const temperatures = data.hourly?.temperature_2m ?? [];
  const weatherCodes = data.hourly?.weathercode ?? [];
  const precipitations = data.hourly?.precipitation_probability ?? [];
  const windSpeeds = data.hourly?.wind_speed_10m ?? [];

  const currentCode = data.current?.weather_code ?? data.current_weather?.weathercode ?? null;
  const currentTemperature = data.current?.temperature_2m ?? data.current_weather?.temperature ?? null;
  const currentWindSpeed = data.current?.wind_speed_10m ?? data.current_weather?.windspeed ?? null;
  const currentTime = data.current?.time ?? data.current_weather?.time ?? new Date().toISOString();

  let feelsLike = data.current?.apparent_temperature ?? null;
  if (feelsLike === null && hourlyTimes.length > 0 && temperatures.length > 0) {
    const index = closestHourlyIndex(hourlyTimes, parseLocalDateTime(currentTime, timezone).getHours(), timezone);
    feelsLike = temperatures[index] ?? null;
  }

  const periods: WeatherPeriod[] = [
    { label: 'manhã', temperatureC: null, condition: 'não informado', precipitationProbability: null, windSpeedKmh: null },
    { label: 'tarde', temperatureC: null, condition: 'não informado', precipitationProbability: null, windSpeedKmh: null },
    { label: 'noite', temperatureC: null, condition: 'não informado', precipitationProbability: null, windSpeedKmh: null },
  ];

  [9, 15, 21].forEach((targetHour, periodIndex) => {
    if (hourlyTimes.length === 0) {
      return;
    }

    const index = closestHourlyIndex(hourlyTimes, targetHour, timezone);
    periods[periodIndex] = {
      label: periods[periodIndex].label,
      temperatureC: temperatures[index] ?? null,
      condition: weatherCodeToText(weatherCodes[index] ?? -1),
      precipitationProbability: precipitations[index] ?? null,
      windSpeedKmh: windSpeeds[index] ?? null,
    };
  });

  const current = {
    temperatureC: currentTemperature,
    feelsLikeC: feelsLike,
    condition: weatherCodeToText(currentCode ?? -1),
    windSpeedKmh: currentWindSpeed,
    weatherCode: currentCode,
    isDay:
      typeof data.current?.is_day === 'number'
        ? data.current.is_day === 1
        : null,
  };

  const currentDate = new Date(currentTime);
  const twelveHoursAgo = new Date(currentDate.getTime() - 12 * 60 * 60 * 1000);

  const last12Hours = hourlyTimes
    .map((hourIso, index): WeatherHistoryPoint | null => {
      const hourDate = new Date(hourIso);
      if (Number.isNaN(hourDate.getTime())) {
        return null;
      }

      if (hourDate < twelveHoursAgo || hourDate > currentDate) {
        return null;
      }

      return {
        timeIso: hourIso,
        temperatureC: temperatures[index] ?? null,
        condition: weatherCodeToText(weatherCodes[index] ?? -1),
        precipitationProbability: precipitations[index] ?? null,
        windSpeedKmh: windSpeeds[index] ?? null,
      };
    })
    .filter((point): point is WeatherHistoryPoint => point !== null);

  const locationLabel = await getLocationLabel(latitude, longitude);

  const historyText =
    last12Hours.length > 0
      ? `Histórico últimas 12h: ${last12Hours
          .map((point) => {
            const hour = new Date(point.timeIso);
            const label = Number.isNaN(hour.getTime())
              ? '--:--'
              : hour.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
            return `${label} ${formatDistance(point.temperatureC, '°C')}, ${point.condition}, chuva ${formatDistance(point.precipitationProbability, '%')}`;
          })
          .join(' | ')}`
      : 'Histórico últimas 12h: não disponível';

  const summaryText = [
    `Localização: ${locationLabel}`,
    `Condição atual: ${current.condition}, ${formatDistance(current.temperatureC, '°C')}, sensação ${formatDistance(current.feelsLikeC, '°C')}, vento ${formatDistance(current.windSpeedKmh, 'km/h')}`,
    `Manhã: ${formatDistance(periods[0].temperatureC, '°C')}, ${periods[0].condition}, chuva ${formatDistance(periods[0].precipitationProbability, '%')}`,
    `Tarde: ${formatDistance(periods[1].temperatureC, '°C')}, ${periods[1].condition}, chuva ${formatDistance(periods[1].precipitationProbability, '%')}`,
    `Noite: ${formatDistance(periods[2].temperatureC, '°C')}, ${periods[2].condition}, chuva ${formatDistance(periods[2].precipitationProbability, '%')}`,
    historyText,
  ].join('\n');

  return {
    locationLabel,
    latitude,
    longitude,
    updatedAt: currentTime,
    current,
    periods,
    last12Hours,
    summaryText,
  };
}
