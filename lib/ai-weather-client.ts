import { isWeatherQuestion, requestedWeatherPlace, type WeatherLocation } from "./ai-weather";
import { aiLiveLocation } from "./ai-live-location";
export async function weatherLocationForQuestion(text: string): Promise<WeatherLocation | undefined> {
  if (!isWeatherQuestion(text)) return undefined;
  const place = requestedWeatherPlace(text);
  if (place) return { status: "named", place };
  return aiLiveLocation.request();
}
