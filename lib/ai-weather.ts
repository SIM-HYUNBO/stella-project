export type WeatherLocation = { status: "ok"; latitude: number; longitude: number } | { status: "named"; place: string } | { status: "denied" | "unavailable" | "timeout" | "unsupported" };
export function isWeatherQuestion(text: string) {
  return /날씨|체감온도|강수확률|기온|습도|우산|비(?:가)?\s*(?:와|오니|올까|올지)|눈(?:이)?\s*(?:와|오니|올까)/i.test(text)
    && !/날씨(?:의)?\s*(?:뜻|정의|원리)|번역|영어로|기후변화|작문|시를\s*써|소설/.test(text);
}
export function requestedWeatherPlace(text: string): string | null {
  if (!isWeatherQuestion(text)) return null;
  const cleaned = text.trim().replace(/(?:오늘|내일|모레|지금|현재|이번\s*주|주말|다음\s*주)(?:은|는)?\s*/g, "");
  const match = cleaned.match(/^([가-힣a-zA-Z][가-힣a-zA-Z\s-]{0,35}?)\s*(?:날씨|기온|체감온도|강수확률)/i);
  if (!match) return null;
  const place = match[1].trim().replace(/(?:에서|의|은|는)$/, "").trim();
  if (!place || /^(?:지금|현재|오늘|내일|모레|주말|이번주|다음주|여기|여기는|우리동네|내동네|위치|근처|내주변|이곳|여기근처|현재위치|내위치|내가있는곳|내가사는곳|와기|좀|자세한|실시간|자세히)$/i.test(place.replace(/\s/g, ""))) return null;
  return place;
}

export type WeatherCardData = { place: string; date: string; dayLabel: string; description: string; temperature: number | null; high: number | null; low: number | null; rainProbability: number | null; wind: number | null; humidity: number | null; time: string };
export function parseWeatherCard(input: unknown): WeatherCardData | null {
  if (!input || typeof input !== "object") return null;
  const v=input as Record<string,unknown>;
  if (typeof v.place!=="string" || typeof v.date!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(v.date) || typeof v.description!=="string") return null;
  const number=(value:unknown,min:number,max:number)=>typeof value==="number" && Number.isFinite(value) && value>=min && value<=max ? value : null;
  return {place:v.place.slice(0,120),date:v.date,dayLabel:["오늘","내일","모레"].includes(String(v.dayLabel))?String(v.dayLabel):v.date,description:v.description.slice(0,60),temperature:number(v.temperature,-100,80),high:number(v.high,-100,80),low:number(v.low,-100,80),rainProbability:number(v.rainProbability,0,100),wind:number(v.wind,0,150),humidity:number(v.humidity,0,100),time:typeof v.time==="string"?v.time.slice(0,25):""};
}
