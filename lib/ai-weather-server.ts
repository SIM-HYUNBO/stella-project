import { isWeatherQuestion, requestedWeatherPlace, type WeatherCardData } from "./ai-weather";
type WeatherResult = { text: string; expires: number };
const cache = new Map<string, WeatherResult>();
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const n = (value: unknown) => finite(value) ? Math.round(value * 10) / 10 : null;
function condition(code: unknown) {
  if (code === 0) return "맑음";
  if ([1,2].includes(Number(code))) return "대체로 맑음/구름 조금";
  if (code === 3) return "흐림";
  if ([45,48].includes(Number(code))) return "안개";
  if ([51,53,55,56,57].includes(Number(code))) return "이슬비";
  if ([61,63,65,66,67,80,81,82].includes(Number(code))) return "비";
  if ([71,73,75,77,85,86].includes(Number(code))) return "눈";
  if ([95,96,99].includes(Number(code))) return "뇌우";
  return "정보 없음";
}
async function json(url: URL) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!response.ok) throw Error("weather unavailable");
  return response.json();
}
export async function buildWeatherContext(question: string, input: unknown, onCard?: (card: WeatherCardData) => void): Promise<string> {
  if (!isWeatherQuestion(question)) return "";
  const value = input && typeof input === "object" ? input as Record<string, unknown> : {};
  const explicitPlace = requestedWeatherPlace(question);
  let latitude: number, longitude: number, label = "현재 위치 주변";
  try {
    // A named city always takes precedence over the device position.
    if (explicitPlace) {
      const query = new URL("https://geocoding-api.open-meteo.com/v1/search");
      query.search = new URLSearchParams({name: explicitPlace, count: "5", language: "ko", format: "json"}).toString();
      const data = await json(query);
      const city = data.results?.find((r: Record<string, unknown>) => finite(r.latitude) && finite(r.longitude));
      if (!city) return "\n[날씨 조회] 사용자가 지정한 지역을 찾지 못했다. 도시와 국가를 더 구체적으로 물어보고, 사용자 위치나 날씨를 임의로 추측하지 마.";
      latitude = city.latitude; longitude = city.longitude;
      label = [city.name,city.admin1,city.country].filter(v => typeof v === "string").join(", ").slice(0,120);
    } else {
      if (value.status !== "ok" || !finite(value.latitude) || !finite(value.longitude) || Math.abs(value.latitude) > 90 || Math.abs(value.longitude) > 180) {
        return "\n[날씨 조회] 현재 위치 권한이 없거나 위치를 얻지 못했다. 사용자의 현재 위치를 안다고 말하지 말고, 위치를 허용하거나 원하는 도시 이름을 알려 달라고 짧게 요청해. IP·프로필·이전 대화로 현재 위치를 추측하지 마.";
      }
      latitude = value.latitude; longitude = value.longitude;
    }
    latitude = Math.round(latitude*100)/100; longitude = Math.round(longitude*100)/100;
    const key = `${latitude},${longitude}`;
    const cached = cache.get(key);
    let report: string;
    if (cached && cached.expires > Date.now()) report = cached.text;
    else {
      const url = new URL(process.env.OPEN_METEO_API_KEY ? "https://customer-api.open-meteo.com/v1/forecast" : "https://api.open-meteo.com/v1/forecast");
      url.search = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude), timezone:"auto", forecast_days:"7", wind_speed_unit:"ms", current:"temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m", hourly:"temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code", daily:"weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max", ...(process.env.OPEN_METEO_API_KEY ? {apikey:process.env.OPEN_METEO_API_KEY} : {}) }).toString();
      const data = await json(url);
      const c = data.current;
      if (!c || !finite(c.temperature_2m) || typeof c.time !== "string" || !Array.isArray(data.daily?.time)) throw Error("missing current weather");
      const hours: Record<string, unknown>[] = [];
      const h = data.hourly || {};
      if (Array.isArray(h.time)) for (let i=0;i<h.time.length && hours.length<12;i++) {
        if (typeof h.time[i] !== "string" || h.time[i] < c.time) continue;
        hours.push({ time:h.time[i],temperature:n(h.temperature_2m?.[i]),feelsLike:n(h.apparent_temperature?.[i]),rainProbability:n(h.precipitation_probability?.[i]),rainMm:n(h.precipitation?.[i]),condition:condition(h.weather_code?.[i]) });
      }
      const daily = data.daily.time.slice(0,7).map((date: string,i: number)=>({ date,condition:condition(data.daily.weather_code?.[i]),high:n(data.daily.temperature_2m_max?.[i]),low:n(data.daily.temperature_2m_min?.[i]),rainProbability:n(data.daily.precipitation_probability_max?.[i]),sunrise:data.daily.sunrise?.[i] || null,sunset:data.daily.sunset?.[i] || null,uv:n(data.daily.uv_index_max?.[i]) }));
      report = JSON.stringify({ provider:"Open-Meteo", source:"https://open-meteo.com/", fetchedAtUTC:new Date().toISOString(), timezone:data.timezone, units:{temperature:"°C",wind:"m/s",humidity:"%",rainProbability:"%",rain:"mm"},current:{ time:c.time,condition:condition(c.weather_code),temperature:n(c.temperature_2m),feelsLike:n(c.apparent_temperature),humidity:n(c.relative_humidity_2m),rainMm:n(c.precipitation),wind:n(c.wind_speed_10m),gust:n(c.wind_gusts_10m),windDirectionDegrees:n(c.wind_direction_10m) },hours,daily });
      if (cache.size>=100) cache.delete(cache.keys().next().value!);
      cache.set(key,{text:report,expires:Date.now()+300000});
    }
    const parsed = JSON.parse(report);
    const dayIndex = /모레/.test(question) ? 2 : /내일/.test(question) ? 1 : 0;
    const day = parsed.daily[dayIndex];
    if (day) onCard?.({place:label,date:day.date,dayLabel:["오늘","내일","모레"][dayIndex],description:dayIndex===0?parsed.current.condition:day.condition,temperature:dayIndex===0?parsed.current.temperature:null,high:day.high,low:day.low,rainProbability:day.rainProbability,wind:dayIndex===0?parsed.current.wind:null,humidity:dayIndex===0?parsed.current.humidity:null,time:parsed.current.time});
    return `\n[확인된 날씨 자료] 지역: ${label}.\n${report}\n위 자료는 Open-Meteo 예보 모델의 현재 추정 및 예보이며 현장 관측이나 정확한 주소 확인이 아니다. 이 자료로 답할 수 있는 날씨 항목은 그대로 사용하고 불필요한 재검색으로 지역을 바꾸지 마. 위도·경도나 정확한 주소는 답변에 노출하지 마. 반드시 해당 지역 현지 날짜/시각을 기준으로 오늘·내일·모레를 구별해. 현재 날씨·기온/체감·오늘 최저/최고·강수확률·바람/습도·필요한 옷차림을 읽기 쉬운 항목으로 충분히 설명해. 요청에 따라 시간대별 또는 주간 예보를 추가해. 누락된 값(null), 미세먼지, 기상특보는 지어내지 말고 별도 확인이 필요하다고 해. 숫자와 단위를 정확히 인용하고, 텍스트 답변에는 [날씨 출처: Open-Meteo](https://open-meteo.com/)를 붙여. 음성 대화에서는 링크를 읽지 말고 출처 이름만 말해.`;
  } catch {
    return "\n[날씨 조회 실패] 날씨 제공 서버가 응답하지 않아 현재 기온과 예보를 확인하지 못했다. 예보 숫자를 만들거나 확인했다고 말하지 마. 사용자가 지역 이름을 지정했다면 웹 검색으로 다시 확인할 수 있지만, 위치를 얻지 못한 경우 먼저 지역 이름을 물어봐.";
  }
}
