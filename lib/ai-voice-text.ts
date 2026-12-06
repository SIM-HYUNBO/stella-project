export const VOICE_RESPONSE_STYLE = `지금은 화면에 글을 보여주지 않는 실시간 음성 대화야.
친구에게 직접 말하듯 자연스러운 한국어 구어체로 답해. 기본은 짧은 1~3문장이고, 자세한 설명을 요청하면 말로 이해할 수 있게 이어서 설명해.
제목, 요약 라벨, 글머리표, 번호 목록, 표, 마크다운, 이모지, 괄호 속 지문, HTML, 코드, 링크, URL, 인용 토큰을 출력하지 마.
기호나 수식은 소리 내어 이해할 수 있는 말로 풀어 줘. 출력 형식이나 네가 느끼는 감정의 지문을 읽지 마.
반복 인사나 끝마다 붙이는 상투적인 질문은 피하고 사용자가 한 말에 바로 반응해.
검색이 필요하면 검색하되 출처는 꼭 필요할 때 기관이나 매체 이름만 자연스러운 문장에 넣어. 모르는 내용은 솔직히 말해.
`;

export function spokenAIText(text: string) {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[\s\S]*?/g, " ")
    .replace(/【[^】]*】|\[\^?\d+\]/g, " ")
    .replace(/^\s*#{1,6}\s+.*$/gm, " ")
    .replace(/^\s*\|.*\|\s*$/gm, " ")
    .replace(/^\s*(?:[-*+•>]\s+|\d+[.)]\s+)/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/[*#_`|]/g, " ")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(new RegExp("[\\p{Extended_Pictographic}\\uFE0F\\u200D]", "gu"), " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, " 그리고 ")
    .replace(/\s+/g, " ").trim();
  return normalizeKoreanSpeech(cleaned);
}

const DIGITS = ["영","일","이","삼","사","오","육","칠","팔","구"];
export function koreanSpeechNumber(input: string): string {
  const value=input.replace(/,/g,"");
  const sign=value.startsWith("-")?"마이너스 ":"";
  const [integer,fraction]=value.replace(/^[+-]/,"").split(".");
  if(!/^\d+$/.test(integer) || integer.length>12)return value;
  let number=Number(integer), result="",group=0;
  const big=["","만","억"];
  while(number>0){let part=number%10000,small="";const units=["","십","백","천"];
    for(let i=0;i<4;i++){const digit=part%10;if(digit)small=(digit===1&&i>0?"":DIGITS[digit])+units[i]+small;part=Math.floor(part/10);}
    if(small)result=((small==="일"&&group===1)?"":small)+big[group]+result;
    number=Math.floor(number/10000);group++;
  }
  return sign+(result||"영")+(fraction?" 점 "+fraction.split("").map(v=>DIGITS[Number(v)]).join(" "):"");
}
function nativeCount(number:number) {
  const small=["","한","두","세","네","다섯","여섯","일곱","여덟","아홉"];
  const tens=["","열","스물","서른","마흔","쉰","예순","일흔","여든","아흔"];
  if(number<1||number>99)return koreanSpeechNumber(String(number));
  if(number===20)return "스무";
  return tens[Math.floor(number/10)]+small[number%10];
}
export function normalizeKoreanSpeech(text:string) {
  const scalar="[+-]?\\d[\\d,]*(?:\\.\\d+)?";
  let value=text.replace(/−/g,"-")
    .replace(/\bWAGIE\b/gi,"와기").replace(/\bOpen-Meteo\b/gi,"오픈 메테오")
    .replace(/\bChatGPT\b/gi,"챗지피티").replace(/\bAI\b/g,"에이아이")
    .replace(/(\d{4})-(\d{2})-(\d{2})(?:T(?=\d{2}:)|\b)/g,(_,y,m,d)=>`${koreanSpeechNumber(y)}년 ${koreanSpeechNumber(m)}월 ${koreanSpeechNumber(d)}일 `)
    .replace(/(?:(오전|오후)\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?/g,(original,period,h,m,s)=>{
      const hour=Number(h),minute=Number(m),second=Number(s||0);if(hour>23||minute>59||second>59)return original;
      return `${period|| (hour<12?"오전":"오후")} ${nativeCount(hour%12||12)} 시${minute?" "+koreanSpeechNumber(m)+" 분":""}${second?" "+koreanSpeechNumber(s)+" 초":""}`;
    })
    .replace(/(\d+(?:\.\d+)?)\s*[~∼–]\s*(\d+(?:\.\d+)?)/g,"$1에서 $2");
  const rules:[string,(raw:string)=>string][]=[
    ["(?:°\\s*C|℃)",n=>n.startsWith("-")?`영하 ${koreanSpeechNumber(n.slice(1))} 도`:`${koreanSpeechNumber(n)} 도`],
    ["(?:°\\s*F|℉)",n=>`화씨 ${koreanSpeechNumber(n)} 도`],
    ["(?:km/h|kmh)",n=>`시속 ${koreanSpeechNumber(n)} 킬로미터`],
    ["m/s",n=>`초속 ${koreanSpeechNumber(n)} 미터`],
    ["(?:μg/m³|µg/m³|μg/m3|µg/m3|ug/m3)",n=>`세제곱미터당 ${koreanSpeechNumber(n)} 마이크로그램`],
    ["hPa",n=>`${koreanSpeechNumber(n)} 헥토파스칼`],
    ["km",n=>`${koreanSpeechNumber(n)} 킬로미터`],
    ["cm",n=>`${koreanSpeechNumber(n)} 센티미터`],
    ["mm",n=>`${koreanSpeechNumber(n)} 밀리미터`],
    ["(?:m²|㎡|m2)",n=>`${koreanSpeechNumber(n)} 제곱미터`],
    ["(?:kg|㎏)",n=>`${koreanSpeechNumber(n)} 킬로그램`],
    ["m",n=>`${koreanSpeechNumber(n)} 미터`],
    ["%",n=>`${koreanSpeechNumber(n)} 퍼센트`],
    ["°",n=>n.startsWith("-")?`영하 ${koreanSpeechNumber(n.slice(1))} 도`:`${koreanSpeechNumber(n)} 도`],
    ["P",n=>`${koreanSpeechNumber(n)} 피`],
  ];
  for(const [unit,spoken]of rules)value=value.replace(new RegExp(`(${scalar})\\s*${unit}(?![a-zA-Z])`,"gi"),(_,n)=>spoken(n));
  value=value.replace(new RegExp(`(${scalar})\\s*(년|월|일|분|초|원|도|퍼센트)`,"g"),(_,n,unit)=>`${koreanSpeechNumber(n)} ${unit}`)
    .replace(/\b(\d{1,2})\s*(개|명|살|시)/g,(_,n,unit)=>`${nativeCount(Number(n))} ${unit}`)
    .replace(/\b-?\d[\d,]*(?:\.\d+)?\b/g,n=>koreanSpeechNumber(n));
  return value.replace(/\s+/g," ").trim();
}
export function speechChunks(text:string,maxLength=220):string[] {
  const sentences:string[]=[];let start=0;
  for(let i=0;i<text.length;i++)if(/[.!?。！？]/.test(text[i]) && (i+1===text.length||/\s/.test(text[i+1])) && !(text[i]==="."&&/\d/.test(text[i-1]||"")&&/\d/.test(text[i+1]||""))){sentences.push(text.slice(start,i+1).trim());start=i+1;}
  if(text.slice(start).trim())sentences.push(text.slice(start).trim());
  const chunks:string[]=[];
  for(let sentence of sentences){while(sentence.length>maxLength){let cut=sentence.lastIndexOf(" ",maxLength);if(cut<maxLength/2)cut=maxLength;chunks.push(sentence.slice(0,cut).trim());sentence=sentence.slice(cut).trim();}if(sentence)chunks.push(sentence);}
  return chunks;
}
