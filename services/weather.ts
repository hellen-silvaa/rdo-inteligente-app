import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { fetchWithRetry } from '@/services/http';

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
    humidity: number | null;
    rainMm: number | null;
    feelsLikeC: number | null;
    condition: string;
    windSpeedKmh: number | null;
    weatherCode: number | null;
    isDay: boolean | null;
  };
  periods: WeatherPeriod[];
  nextHours: WeatherHistoryPoint[];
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
  // O navegador não oferece geocodificação reversa pelo expo-location.
  if (Platform.OS === 'web') {
    return null;
  }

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

async function getLocationLabel(latitude: number, longitude: number) {
  const nativeLabel = await getNativeLocationLabel(latitude, longitude);
  if (nativeLabel) {
    return nativeLabel;
  }

  try {
      const fallbackResponse = await fetchWithRetry(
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
          suburb?: string;
          neighbourhood?: string;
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
      const bairro = fallbackData.address?.suburb ?? fallbackData.address?.neighbourhood;
      const label = buildLocationLabel(bairro && city ? `${bairro}, ${city}` : city, fallbackData.address?.state, fallbackData.address?.country);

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

export async function getApproximateCoordinatesByIp(): Promise<ApproximateCoordinates> {
  try {
    const first = await fetchWithRetry('https://ipwho.is/', { retries: 0 });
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
    const second = await fetchWithRetry('https://ipapi.co/json/', { retries: 0 });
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

  const third = await fetchWithRetry('https://ipinfo.io/json', { retries: 0 });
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
  const response = await fetchWithRetry(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,precipitation,apparent_temperature,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m&past_days=1&forecast_days=2&timezone=auto`,
  );

  if (!response.ok) {
    throw new Error(`Falha ao consultar clima (${response.status}).`);
  }

  const data = (await response.json()) as {
    timezone?: string;
    current?: {
      temperature_2m?: number;
      relative_humidity_2m?: number;
      precipitation?: number;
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
      weather_code?: number[];
      precipitation_probability?: number[];
      wind_speed_10m?: number[];
    };
  };

  const hourlyTimes = data.hourly?.time ?? [];
  const temperatures = data.hourly?.temperature_2m ?? [];
  const weatherCodes = data.hourly?.weather_code ?? [];
  const precipitations = data.hourly?.precipitation_probability ?? [];
  const windSpeeds = data.hourly?.wind_speed_10m ?? [];

  const currentCode = data.current?.weather_code ?? data.current_weather?.weathercode ?? null;
  const currentTemperature = data.current?.temperature_2m ?? data.current_weather?.temperature ?? null;
  const currentWindSpeed = data.current?.wind_speed_10m ?? data.current_weather?.windspeed ?? null;
  const currentTime = data.current?.time ?? data.current_weather?.time ?? new Date().toISOString();

  const feelsLike = data.current?.apparent_temperature ?? null;

  const periods: WeatherPeriod[] = [
    { label: 'manhã', temperatureC: null, condition: 'não informado', precipitationProbability: null, windSpeedKmh: null },
    { label: 'tarde', temperatureC: null, condition: 'não informado', precipitationProbability: null, windSpeedKmh: null },
    { label: 'noite', temperatureC: null, condition: 'não informado', precipitationProbability: null, windSpeedKmh: null },
  ];

  // Os horários vêm no fuso da obra ("AAAA-MM-DDTHH:00"), então comparamos o próprio texto.
  const today = currentTime.slice(0, 10);
  [9, 15, 21].forEach((targetHour, periodIndex) => {
    const index = hourlyTimes.indexOf(`${today}T${String(targetHour).padStart(2, '0')}:00`);
    if (index < 0) {
      return;
    }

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
    humidity: data.current?.relative_humidity_2m ?? null,
    rainMm: data.current?.precipitation ?? null,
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

  const fromHour = `${currentTime.slice(0, 13)}:00`;
  const start = Math.max(0, hourlyTimes.findIndex((hour) => hour >= fromHour));
  const nextHours = hourlyTimes.slice(start, start + 12).map((timeIso, offset) => ({
    timeIso,
    temperatureC: temperatures[start + offset] ?? null,
    condition: weatherCodeToText(weatherCodes[start + offset] ?? -1),
    precipitationProbability: precipitations[start + offset] ?? null,
    windSpeedKmh: windSpeeds[start + offset] ?? null,
  }));

  const locationLabel = await getLocationLabel(latitude, longitude);

  const summaryText = [
    `Localização: ${locationLabel}`,
    `Condição atual: ${current.condition}, ${formatDistance(current.temperatureC, '°C')}, sensação ${formatDistance(current.feelsLikeC, '°C')}, vento ${formatDistance(current.windSpeedKmh, 'km/h')}`,
    `Manhã: ${formatDistance(periods[0].temperatureC, '°C')}, ${periods[0].condition}, chuva ${formatDistance(periods[0].precipitationProbability, '%')}`,
    `Tarde: ${formatDistance(periods[1].temperatureC, '°C')}, ${periods[1].condition}, chuva ${formatDistance(periods[1].precipitationProbability, '%')}`,
    `Noite: ${formatDistance(periods[2].temperatureC, '°C')}, ${periods[2].condition}, chuva ${formatDistance(periods[2].precipitationProbability, '%')}`,
  ].join('\n');

  return {
    locationLabel,
    latitude,
    longitude,
    updatedAt: currentTime,
    current,
    periods,
    nextHours,
    last12Hours,
    summaryText,
  };
}
